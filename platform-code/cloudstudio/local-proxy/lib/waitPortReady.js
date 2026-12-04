const fs = require("node:fs")
const net = require("node:net")

/**
 * 单次探测本地 TCP 端口是否可连（3-way handshake 成功即视为就绪）。
 *
 * 使用 net.createConnection 而不是 http HEAD：
 *  - 应用可能是 raw TCP / WebSocket-only / gRPC, HTTP 语义探测会误报;
 *  - 端口在监听但 HTTP 层还没就绪(比如 Rails/Django 冷启动)时, TCP 已可连,
 *    实际反代过去也能等到应用响应, 无需再 HTTP probe.
 *
 * 成功路径用 socket.end() 而不是 destroy(), 减少上游应用日志里的
 * "connection reset by peer" 噪音(fin vs rst).
 */
function probeOnce(port, host, probeTimeoutMs) {
  return new Promise((resolve) => {
    let done = false
    const finish = (ok, closer) => {
      if (done) return
      done = true
      try {
        closer()
      } catch (_) {
        /* ignore */
      }
      resolve(ok)
    }
    const socket = net.createConnection({ host, port })
    socket.setTimeout(probeTimeoutMs)
    socket.once("connect", () => finish(true, () => socket.end()))
    socket.once("error", () => finish(false, () => socket.destroy()))
    socket.once("timeout", () => finish(false, () => socket.destroy()))
  })
}

// ---------------------------------------------------------------------------
// .cloudstudio 端口白名单
//
// 门禁语义: 只对"应用侧承诺会拉起的端口"做阻塞等待,野端口保持"立即失败"老语义.
//
// 数据源选择 (为什么不用 /run/cloudstudio/.port.config.json):
//   .port.config.json 是 VSCode 端口管理插件用于**权限公开/私密**的用户手动配置,
//   跟 app 启动 / 端口 bind 完全无关. 用户 app冷启动时该文件多半空的,
//   isRegisteredPort 会误判"未注册"→ 立即失败 → 与老版无差, 修复失效.
//
// 正确的信号是 .cloudstudio TOML 里 [[app]].port ——那是 pty-server 承诺会
// 拉起的应用端口, 写入时机是 sandbox 启动 / replaceCloudStudioConfig 调用后立即,
// 早于用户 app 完成 bind.
//
// TOML 全量解析需要 @iarna/toml 依赖, local-proxy 目前很轻量, 这里用一个
// 简单正则只抽 `port = 数字` 行 (兼容 `port=3001` / `port = 3001` /
// 有制表符 / 前后空白). 不做完整 TOML 校验, 精度足够门禁用途.
// ---------------------------------------------------------------------------

const WORKSPACE_TOML = "/workspace/.cloudstudio"
const ETC_TOML = "/etc/cloudstudio/.cloudstudio"
// 匹配 `port = 数字` 行, 兼容 TOML 数字分隔符下划线 (@iarna/toml stringify 会
// 把 3001 写成 `3_001`, 直接 \d+ 会漏; 允许 [\d_]+, 解析时 replace(/_/g, "")).
const PORT_LINE_RE = /^[ \t]*port[ \t]*=[ \t]*([\d_]+)[ \t]*$/gm

// 读文件 + mtime 缓存, 避免每次请求 fs.readFile.
// 缓存粒度 500ms 足够吸收冷启动峰值 QPS, 且不会阻碍用户随时改.cloudstudio 生效.
const tomlCache = new Map() // path → { mtimeMs, ports: Set<number>, cachedAt }
const TOML_CACHE_TTL_MS = 500

function loadPortsFromToml(filePath) {
  const cached = tomlCache.get(filePath)
  if (cached && Date.now() - cached.cachedAt < TOML_CACHE_TTL_MS) {
    return cached.ports
  }
  try {
    const stat = fs.statSync(filePath)
    if (cached && stat.mtimeMs === cached.mtimeMs) {
      cached.cachedAt = Date.now()
      return cached.ports
    }
    const content = fs.readFileSync(filePath, "utf8")
    const ports = new Set()
    // 用 exec 循环, 避免 String.matchAll 老 node兼容问题
    let m
    PORT_LINE_RE.lastIndex = 0
    while ((m = PORT_LINE_RE.exec(content)) !== null) {
      // 去掉 TOML 数字分隔符下划线 (3_001 → 3001)
      const n = Number(m[1].replace(/_/g, ""))
      if (Number.isInteger(n) && n > 0) ports.add(n)
    }
    tomlCache.set(filePath, { mtimeMs: stat.mtimeMs, ports, cachedAt: Date.now() })
    return ports
  } catch (_) {
    // 文件不存在或读失败, 缓存空集合并短TTL 内不再重试
    const empty = new Set()
    tomlCache.set(filePath, { mtimeMs: 0, ports: empty, cachedAt: Date.now() })
    return empty
  }
}

/**
 * 判断端口是否在 .cloudstudio (workspace 或 etc) 里声明过.
 */
function isRegisteredPort(port) {
  try {
    const p = Number(port)
    if (!Number.isInteger(p) || p <= 0) return false
    const wsPorts = loadPortsFromToml(WORKSPACE_TOML)
    if (wsPorts.has(p)) return true
    const etcPorts = loadPortsFromToml(ETC_TOML)
    return etcPorts.has(p)
  } catch (_) {
    return false
  }
}

/** 只给测试用, 清空 toml cache (让 mock fs 生效) */
function _resetTomlCacheForTests() {
  tomlCache.clear()
}

// ---------------------------------------------------------------------------
// in-flight promise 去重
//
// 场景: 浏览器打开发布页时会并发 20+ 请求 (html + js + css + api), 每个都会独立
// 进入 waitPortReady, 就是 20 个独立轮询循环 —— 服务器/socket 压力放大 20x,
// 上游应用没起来时还会同时 hold 住 20 个响应最多 15s.
//
// 用一个 (host,port) → Promise 的 Map, 相同 host:port 的并发等待共享同一个
// promise; 结束(命中或超时)时立即 delete, 下一次请求进入时才会新建轮询循环.
// ---------------------------------------------------------------------------

const inflight = new Map() // "host:port" → Promise<boolean>

/**
 * 阻塞等待 localhost:port TCP 就绪, 用于修复"沙箱起来了但 .cloudstudio 拉起的
 * 用户 app 还没 bind 端口"导致的 ECONNREFUSED 短路失败。
 *
 * 策略:
 *   1. 快路径: 一次 probe 命中即返回 true, 增加 <5ms 延迟, 对已就绪场景几乎无感;
 *   2. 未注册端口 (.cloudstudio 里没声明): 保持老语义, 不做阻塞等待,
 *      上层反代到 http-proxy 后自然抛 ECONNREFUSED, 快速失败;
 *   3. 注册端口: intervalMs 一次轮询, 命中即返, 最多等 deadlineMs (默认 15s);
 *   4. 并发去重: 相同 (host,port) 的同时等待共享同一个 promise, 避免连接暴涨.
 *
 * 该函数不抛异常, 所有错误路径归到"未就绪"; 调用方按 false 走504兜底即可。
 *
 * @param {number|string} port 目标端口
 * @param {string} host 目标 host, 默认 localhost
 * @param {object} opts { deadlineMs, intervalMs, probeTimeoutMs, requireRegistered }
 * @returns {Promise<boolean>}
 */
function waitPortReady(port, host = "localhost", opts = {}) {
  const {
    deadlineMs = 30_000,
    intervalMs = 300,
    probeTimeoutMs = 500,
    // requireRegistered=true 时, 只有 .cloudstudio 声明过的端口才等; false 时无脑等 (给测试用)
    requireRegistered = true,
  } = opts

  const key = `${host}:${port}`
  const existing = inflight.get(key)
  if (existing) return existing

  const p = (async () => {
    // 快路径
    if (await probeOnce(port, host, probeTimeoutMs)) return true
    if (requireRegistered && !isRegisteredPort(port)) return false
    const deadline = Date.now() + deadlineMs
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, intervalMs))
      if (await probeOnce(port, host, probeTimeoutMs)) return true
    }
    return false
  })().finally(() => {
    inflight.delete(key)
  })

  inflight.set(key, p)
  return p
}

module.exports = {
  waitPortReady,
  isRegisteredPort,
  probeOnce,
  _resetTomlCacheForTests,
}
