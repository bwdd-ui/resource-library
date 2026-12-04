// pathProxy 集成测试
//
// 起一个真实的upstream server (代替沙箱里的用户 app) 和一个内嵌的
// local-proxy handler, 用 http 客户端打进来, 验证:
//   1. 端口已就绪 → 200 (反代成功)
//   2. 未注册端口 + 未就绪 → 500 (老语义, 保持立即失败)
//   3. 注册端口 + 冷启动 → 200 (阻塞等就绪后反代成功)
//   4. 注册端口 + 一直不起 → 504 (超时兜底, 不是 500)
//   5. LOCAL_PROXY_WAIT_PORT_READY=0 → 未就绪立即 500 (回退老实现)
//   6. LOCAL_PROXY_WAIT_DEADLINE_MS=0 → 同5(env 显式关掉)
//   7. 客户端在等待期间断开 → 不写响应(不 write after end)
//
// 注意: pathProxy.js 里 WAIT_ENABLED / WAIT_DEADLINE_MS 是 module 加载时 freeze 的,
// 每个环境变量组合都要用独立的 require.cache 隔离(delete + re-require).

const test = require("node:test")
const assert = require("node:assert/strict")
const http = require("node:http")
const net = require("node:net")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const express = require("express")

const pathProxyPath = require.resolve("../lib/pathProxy")
const waitPortReadyPath = require.resolve("../lib/waitPortReady")

// 用临时文件 + fs monkey patch 让 .cloudstudio 白名单可控
let mockTomlContent = ""
const realStatSync = fs.statSync
const realReadFileSync = fs.readFileSync
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pp-int-"))
const tmpToml = path.join(tmpDir, ".cloudstudio")
fs.statSync = function (p, ...rest) {
  if (p === "/workspace/.cloudstudio" || p === "/etc/cloudstudio/.cloudstudio") {
    if (mockTomlContent === null) {
      const err = new Error("ENOENT")
      err.code = "ENOENT"
      throw err
    }
    fs.writeFileSync(tmpToml, mockTomlContent)
    return realStatSync(tmpToml, ...rest)
  }
  return realStatSync(p, ...rest)
}
fs.readFileSync = function (p, ...rest) {
  if (p === "/workspace/.cloudstudio" || p === "/etc/cloudstudio/.cloudstudio") {
    if (mockTomlContent === null) {
      const err = new Error("ENOENT")
      err.code = "ENOENT"
      throw err
    }
    return mockTomlContent
  }
  return realReadFileSync(p, ...rest)
}

function setMockToml(content) {
  mockTomlContent = content
}

// 每次要换环境变量时用:清缓存 → 重新 require.
// 注意: pathProxy.js 顶部 require('./waitPortReady') 是 destructure 拿函数引用,
// 必须**同时**清 pathProxy + waitPortReady 缓存, 再重新 require.
function reloadPathProxy(env = {}) {
  for (const [k, v] of Object.entries(env)) {
    if (v === null || v === undefined) delete process.env[k]
    else process.env[k] = v
  }
  delete require.cache[pathProxyPath]
  delete require.cache[waitPortReadyPath]
  // 顺便重置 toml 缓存(waitPortReady 的模块内 map)
  const wpr = require("../lib/waitPortReady")
  wpr._resetTomlCacheForTests()
  // reload pathProxy(会 require waitPortReady 拿到刚刚重置的 module)
  delete require.cache[pathProxyPath]
  return require("../lib/pathProxy").pathProxy
}

function listenTemp(handler) {
  return new Promise((resolve) => {
    const server = net.createServer(handler || (() => {}))
    server.listen(0, "127.0.0.1", () => {
      resolve({ server, port: server.address().port })
    })
  })
}

async function getRefusedPort() {
  const { server, port } = await listenTemp()
  await new Promise((r) => server.close(r))
  return port
}

async function startUpstream(body = "hello world") {
  const app = express()
  app.get("/greet", (req, res) => {
    res.set("Content-Type", "application/json").send(JSON.stringify({ msg: body }))
  })
  const server = app.listen(0, "127.0.0.1")
  await new Promise((r) => server.once("listening", r))
  return {
    port: server.address().port,
    close: () => new Promise((r) => server.close(r)),
  }
}

async function startLocalProxy(pathProxy) {
  const app = express()
  const PathReg = /^\/proxy\/(\d+)(\/.*)?$/
  app.all(PathReg, (req, res) => {
    Promise.resolve(pathProxy.proxy(req, res)).catch((err) => {
      if (!res.headersSent) res.status(500).send((err && err.message) || "err")
    })
  })
  const server = app.listen(0, "127.0.0.1")
  await new Promise((r) => server.once("listening", r))
  return {
    base: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((r) => server.close(r)),
  }
}

function request(url) {
  return new Promise((resolve, reject) => {
    http
      .get(url, (res) => {
        const chunks = []
        res.on("data", (c) => chunks.push(c))
        res.on("end", () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString("utf8") }))
      })
      .on("error", reject)
  })
}

test("集成: 端口已就绪 → 200 反代成功", async () => {
  setMockToml(null)
  const pathProxy = reloadPathProxy({ LOCAL_PROXY_WAIT_PORT_READY: undefined })
  const upstream = await startUpstream("case1")
  const proxy = await startLocalProxy(pathProxy)
  try {
    const r = await request(`${proxy.base}/proxy/${upstream.port}/greet`)
    assert.equal(r.status, 200)
    assert.ok(r.body.includes("case1"))
  } finally {
    await proxy.close()
    await upstream.close()
  }
})

test("集成: 未注册端口 + 未就绪 → 500 快速失败 (老语义)", async () => {
  setMockToml("") // 白名单空 → 视为未注册
  const pathProxy = reloadPathProxy({ LOCAL_PROXY_WAIT_PORT_READY: undefined })
  const deadPort = await getRefusedPort()
  const proxy = await startLocalProxy(pathProxy)
  try {
    const t0 = Date.now()
    const r = await request(`${proxy.base}/proxy/${deadPort}/greet`)
    const cost = Date.now() - t0
    // 500 是保底期望 —— http-proxy error handler 抛出.
    // body 可能为空或含 ECONNREFUSED, 取决于 http-proxy 版本, 不严格断言.
    assert.equal(r.status, 500)
    assert.ok(cost < 1500, `should fail fast, cost=${cost}ms`)
  } finally {
    await proxy.close()
  }
})

test("集成: 注册端口 + 冷启动 (800ms 后拉起) → 200", async () => {
  const targetPort = await getRefusedPort()
  setMockToml(`[[app]]
name = "coldstart"
port = ${targetPort}
cmd = "x"
`)
  const pathProxy = reloadPathProxy({
    LOCAL_PROXY_WAIT_PORT_READY: undefined,
    LOCAL_PROXY_WAIT_DEADLINE_MS: "5000",
  })
  const proxy = await startLocalProxy(pathProxy)
  let upstream
  const raisePromise = new Promise((resolve) => {
    setTimeout(async () => {
      const app = express()
      app.get("/greet", (req, res) => res.json({ msg: "coldstart-ok" }))
      const server = app.listen(targetPort, "127.0.0.1")
      server.once("listening", () => resolve({ server }))
    }, 800)
  })
  try {
    const t0 = Date.now()
    const [r, raised] = await Promise.all([request(`${proxy.base}/proxy/${targetPort}/greet`), raisePromise])
    const cost = Date.now() - t0
    upstream = raised.server
    assert.equal(r.status, 200)
    assert.ok(r.body.includes("coldstart-ok"))
    assert.ok(cost >= 700 && cost < 2500, `should wait for coldstart, cost=${cost}ms`)
  } finally {
    if (upstream) await new Promise((r) => upstream.close(r))
    await proxy.close()
  }
})

test("集成: 注册端口 + 一直不起 → 504 超时兜底", async () => {
  const deadPort = await getRefusedPort()
  setMockToml(`[[app]]
name = "nostart"
port = ${deadPort}
cmd = "x"
`)
  const pathProxy = reloadPathProxy({
    LOCAL_PROXY_WAIT_PORT_READY: undefined,
    LOCAL_PROXY_WAIT_DEADLINE_MS: "800",
  })
  const proxy = await startLocalProxy(pathProxy)
  try {
    const t0 = Date.now()
    const r = await request(`${proxy.base}/proxy/${deadPort}/greet`)
    const cost = Date.now() - t0
    assert.equal(r.status, 504)
    assert.ok(r.body.includes("not ready"), `504 body should mention not ready: ${r.body}`)
    assert.ok(cost >= 700 && cost < 2500, `should exhaust deadline, cost=${cost}ms`)
  } finally {
    await proxy.close()
  }
})

test("集成: LOCAL_PROXY_WAIT_PORT_READY=0 → 未就绪立即 500 (老实现)", async () => {
  const deadPort = await getRefusedPort()
  setMockToml(`[[app]]
name = "wontwait"
port = ${deadPort}
cmd = "x"
`)
  const pathProxy = reloadPathProxy({
    LOCAL_PROXY_WAIT_PORT_READY: "0",
    LOCAL_PROXY_WAIT_DEADLINE_MS: "10000",
  })
  const proxy = await startLocalProxy(pathProxy)
  try {
    const t0 = Date.now()
    const r = await request(`${proxy.base}/proxy/${deadPort}/greet`)
    const cost = Date.now() - t0
    assert.equal(r.status, 500)
    assert.ok(cost < 1000, `WAIT_PORT_READY=0 should fail fast, cost=${cost}ms`)
  } finally {
    await proxy.close()
    delete process.env.LOCAL_PROXY_WAIT_PORT_READY
    delete process.env.LOCAL_PROXY_WAIT_DEADLINE_MS
  }
})

test("集成: LOCAL_PROXY_WAIT_DEADLINE_MS=0 → 显式禁用等待, 立即失败", async () => {
  const deadPort = await getRefusedPort()
  setMockToml(`[[app]]
name = "explicit-zero"
port = ${deadPort}
cmd = "x"
`)
  const pathProxy = reloadPathProxy({
    LOCAL_PROXY_WAIT_PORT_READY: undefined,
    LOCAL_PROXY_WAIT_DEADLINE_MS: "0",
  })
  const proxy = await startLocalProxy(pathProxy)
  try {
    const t0 = Date.now()
    const r = await request(`${proxy.base}/proxy/${deadPort}/greet`)
    const cost = Date.now() - t0
    // deadline=0 应视为"禁用等待", 走http-proxy 老路径, 立即 500
    assert.equal(r.status, 500)
    assert.ok(cost < 500, `DEADLINE=0 should fail fast, cost=${cost}ms`)
  } finally {
    await proxy.close()
    delete process.env.LOCAL_PROXY_WAIT_DEADLINE_MS
  }
})

test("集成: 客户端在等待期间断开 → 不写响应, 无 write-after-end 异常", async () => {
  const deadPort = await getRefusedPort()
  setMockToml(`[[app]]
name = "abort"
port = ${deadPort}
cmd = "x"
`)
  const pathProxy = reloadPathProxy({
    LOCAL_PROXY_WAIT_PORT_READY: undefined,
    LOCAL_PROXY_WAIT_DEADLINE_MS: "1500",
  })
  const proxy = await startLocalProxy(pathProxy)
  //捕获进程级 uncaughtException, 检查有没有 write-after-end 之类的异常
  let caught = null
  const listener = (err) => {
    caught = err
  }
  process.once("uncaughtException", listener)
  try {
    // 发起请求 200ms 后主动断开
    const url = `${proxy.base}/proxy/${deadPort}/greet`
    const req = http.get(url, () => {})
    req.on("error", () => {
      /* 客户端 abort 会触发 error, 忽略 */
    })
    setTimeout(() => req.destroy(), 200)
    // 等 pathProxy 内部走完 deadline
    await new Promise((r) => setTimeout(r, 2000))
    assert.equal(caught, null, `no uncaughtException expected, got: ${caught && caught.stack}`)
  } finally {
    process.removeListener("uncaughtException", listener)
    await proxy.close()
    delete process.env.LOCAL_PROXY_WAIT_DEADLINE_MS
  }
})

test("集成: 非法路径 → 400Invalid proxy path", async () => {
  const pathProxy = reloadPathProxy({ LOCAL_PROXY_WAIT_PORT_READY: undefined })
  let status = 0
  let body = ""
  const res = {
    status: (s) => {
      status = s
      return res
    },
    send: (b) => {
      body = b
      return res
    },
    json: (o) => {
      body = JSON.stringify(o)
      return res
    },
    headersSent: false,
    writableEnded: false,
  }
  const req = {
    path: "/proxy/notanumber",
    originalUrl: "/proxy/notanumber",
    once: () => {},
    removeListener: () => {},
  }
  await pathProxy.proxy(req, res)
  assert.equal(status, 400)
  assert.ok(body.includes("Invalid"))
})
