// waitPortReady 单元测试
//
// 用 node:test + node:assert (node 18+ 内置), 避免额外 devDependency 依赖.
// 运行: node --test test/waitPortReady.test.js  (或 yarn test)
//
// 测试策略:
//   - 起一个真实的本地 TCP server 制造"端口就绪"场景;
//   - 用一个"曾监听、现已关闭"的端口制造 ECONNREFUSED 场景;
//   - 用临时 .cloudstudio 文件控制"注册端口"白名单.

const test = require("node:test")
const assert = require("node:assert/strict")
const net = require("node:net")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")

// 用一个可写的临时文件替代 /workspace/.cloudstudio 只读位置.
// 直接 monkey-patch fs.statSync/readFileSync 让 waitPortReady 里的两个绝对路径
// 都指向 tmp 里的这份 mock 内容.
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "wpready-"))
const tmpToml = path.join(tmpDir, ".cloudstudio")
let mockTomlContent = "" // 每个用例前设

const realStatSync = fs.statSync
const realReadFileSync = fs.readFileSync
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

const { probeOnce, isRegisteredPort, waitPortReady, _resetTomlCacheForTests } = require("../lib/waitPortReady")

function setMockToml(content) {
  mockTomlContent = content
  _resetTomlCacheForTests()
}

// 找一个空闲端口给测试用
function listenTemp(handler) {
  return new Promise((resolve) => {
    const server = net.createServer(handler || (() => {}))
    server.listen(0, "127.0.0.1", () => {
      resolve({ server, port: server.address().port })
    })
  })
}

// 拿一个"曾经监听、现在已关闭"的端口, 用来制造 ECONNREFUSED
async function getRefusedPort() {
  const { server, port } = await listenTemp()
  await new Promise((r) => server.close(r))
  return port
}

test("probeOnce: 端口已监听 → true", async () => {
  const { server, port } = await listenTemp()
  try {
    const ok = await probeOnce(port, "127.0.0.1", 500)
    assert.equal(ok, true)
  } finally {
    server.close()
  }
})

test("probeOnce: 端口未监听 → false, 不 hang", async () => {
  const port = await getRefusedPort()
  const t0 = Date.now()
  const ok = await probeOnce(port, "127.0.0.1", 500)
  const cost = Date.now() - t0
  assert.equal(ok, false)
  assert.ok(cost < 500, `should fail fast, got ${cost}ms`)
})

test("probeOnce: 未监听端口并发 3 次 - 全部快速 false", async () => {
  const port = await getRefusedPort()
  const t0 = Date.now()
  const results = await Promise.all([
    probeOnce(port, "127.0.0.1", 300),
    probeOnce(port, "127.0.0.1", 300),
    probeOnce(port, "127.0.0.1", 300),
  ])
  const cost = Date.now() - t0
  assert.deepEqual(results, [false, false, false])
  assert.ok(cost < 1500, `parallel probes should fail fast, got ${cost}ms`)
})

test("isRegisteredPort: .cloudstudio 不存在 → false", () => {
  setMockToml(null)
  assert.equal(isRegisteredPort(3001), false)
})

test("isRegisteredPort: 空.cloudstudio → false", () => {
  setMockToml("")
  assert.equal(isRegisteredPort(3001), false)
})

test("isRegisteredPort: .cloudstudio 声明 port=3001 → true", () => {
  setMockToml(`[[app]]
name = "test"
port = 3001
cmd = "python tmp.py"
`)
  assert.equal(isRegisteredPort(3001), true)
  assert.equal(isRegisteredPort("3001"), true) // 字符串 port 也认
  assert.equal(isRegisteredPort(9999), false)
})

test("isRegisteredPort: 多 app 段- 每个 port 都命中", () => {
  setMockToml(`[[app]]
name = "web"
port = 3001
cmd = "node server.js"

[[app]]
name="api"
port=8080
cmd = "python api.py"
`)
  assert.equal(isRegisteredPort(3001), true)
  assert.equal(isRegisteredPort(8080), true)
  assert.equal(isRegisteredPort(9999), false)
})

test("isRegisteredPort: TOML 数字分隔符 (3_001, 20_000) 也识别", () => {
  // @iarna/toml stringify 会把 >= 1000 的数字写成 3_001 / 20_000 等格式,
  // 之前正则 \d+ 会漏, 已改成 [\d_]+ 后 replace(/_/g,""), 见issue #81580.
  setMockToml(`[[app]]
name = "web"
port = 3_001
cmd = "node server.js"

[[app]]
name="metrics"
port = 20_000
cmd = "python m.py"
`)
  assert.equal(isRegisteredPort(3001), true)
  assert.equal(isRegisteredPort(20000), true)
  assert.equal(isRegisteredPort(3_001), true)
  assert.equal(isRegisteredPort(9999), false)
})

test("waitPortReady: 快路径 - 端口已就绪立即返 true (<50ms)", async () => {
  setMockToml(null) // 白名单不用, 快路径先命中
  const { server, port } = await listenTemp()
  try {
    const t0 = Date.now()
    const ok = await waitPortReady(port, "127.0.0.1", { deadlineMs: 5000 })
    const cost = Date.now() - t0
    assert.equal(ok, true)
    assert.ok(cost < 50, `fast path expected <50ms, got ${cost}ms`)
  } finally {
    server.close()
  }
})

test("waitPortReady: 未注册端口 - 不阻塞立即返 false", async () => {
  setMockToml(`[[app]]
name = "other"
port = 9999
cmd = "x"
`)
  const port = await getRefusedPort()
  const t0 = Date.now()
  const ok = await waitPortReady(port, "127.0.0.1", { deadlineMs: 10_000 })
  const cost = Date.now() - t0
  assert.equal(ok, false)
  assert.ok(cost < 800, `unregistered port should fail fast, got ${cost}ms`)
})

test("waitPortReady: 注册端口冷启动 - 中途起来 → 命中返 true", async () => {
  const port = await getRefusedPort()
  setMockToml(`[[app]]
name = "coldstart"
port = ${port}
cmd = "x"
`)
  let server
  const raiseAt = 800
  setTimeout(() => {
    server = net.createServer(() => {})
    server.listen(port, "127.0.0.1")
  }, raiseAt)
  try {
    const t0 = Date.now()
    const ok = await waitPortReady(port, "127.0.0.1", {
      deadlineMs: 5_000,
      intervalMs: 150,
    })
    const cost = Date.now() - t0
    assert.equal(ok, true)
    assert.ok(cost >= raiseAt - 100, `should wait for server, cost=${cost}ms`)
    assert.ok(cost < raiseAt + 1500, `should catch up quickly after raise, cost=${cost}ms`)
  } finally {
    if (server) await new Promise((r) => server.close(r))
  }
})

test("waitPortReady: 注册端口一直不起来 - 到 deadline 返 false", async () => {
  const port = await getRefusedPort()
  setMockToml(`[[app]]
name = "nostart"
port = ${port}
cmd = "x"
`)
  const t0 = Date.now()
  const ok = await waitPortReady(port, "127.0.0.1", {
    deadlineMs: 800,
    intervalMs: 100,
  })
  const cost = Date.now() - t0
  assert.equal(ok, false)
  assert.ok(cost >= 700 && cost < 2500, `should exhaust deadline, cost=${cost}ms`)
})

test("waitPortReady: requireRegistered=false - 不看白名单也阻塞等", async () => {
  setMockToml(null)
  const port = await getRefusedPort()
  const t0 = Date.now()
  const ok = await waitPortReady(port, "127.0.0.1", {
    deadlineMs: 400,
    intervalMs: 100,
    requireRegistered: false,
  })
  const cost = Date.now() - t0
  assert.equal(ok, false)
  assert.ok(cost >= 350, `should still wait deadline when requireRegistered=false, cost=${cost}ms`)
})

test("waitPortReady: in-flight 去重 - 同一 host:port 并发等待共享 promise", async () => {
  const port = await getRefusedPort()
  setMockToml(`[[app]]
name = "dedup"
port = ${port}
cmd = "x"
`)
  // 起 5 个并发等待同一个未就绪端口, 都会 miss 缓存, 最多等400ms
  const t0 = Date.now()
  const results = await Promise.all([
    waitPortReady(port, "127.0.0.1", { deadlineMs: 400, intervalMs: 100 }),
    waitPortReady(port, "127.0.0.1", { deadlineMs: 400, intervalMs: 100 }),
    waitPortReady(port, "127.0.0.1", { deadlineMs: 400, intervalMs: 100 }),
    waitPortReady(port, "127.0.0.1", { deadlineMs: 400, intervalMs: 100 }),
    waitPortReady(port, "127.0.0.1", { deadlineMs: 400, intervalMs: 100 }),
  ])
  const cost = Date.now() - t0
  assert.deepEqual(results, [false, false, false, false, false])
  // 5 个真独立轮询会串行叠加或大量 socket 并发; 去重后只有一个 loop 应≈400ms.
  // 允许 1s 上限 (含调度抖动).
  assert.ok(cost < 1200, `dedup should share one wait loop, cost=${cost}ms`)
})
