import { spawn } from "child_process"
import { randomUUID } from "crypto"
import http from "http"
import net from "net"
import path from "path"
import { fileURLToPath } from "url"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// 存储 requestId 和过期时间的 Map
const registryMap = new Map()

// 定时器引用
let schedulerTimer = null

// 保活服务进程管理
const KEEPALIVE_PORT = 52025
// AGS 沙箱保活请求的域名前缀
const AGS_HOST_PREFIX = "miniprogram"
let keepaliveSecret = null
let keepaliveProcess = null
let keepalivePid = null

// CS 沙箱保活回环入口。沙箱侧自己"解析"healthz.local：直连 bridge 网关 172.24.0.1
// （space-proxy-v2 在此监听 :80），并在报文里带 Host: healthz.local 供其 @healthz 匹配器命中，
// 由 space-proxy-v2 按源容器 IP 反查后回环到本沙箱 65213/healthz。
//
// 为何用底层 http.request 而非 fetch：Host 是 fetch/undici 的 forbidden header，会被强制用 URL
// 的 authority 覆盖（实测拿不到 healthz.local）。http.request 才能把「连接目标(IP)」与「Host 头(域名)」
// 分开控制，从而不依赖容器 /etc/hosts 注入或 DNS 解析（healthz.local 本无处可解析），自包含且稳妥。
// 相比原先经完整公网域名(52025-<spaceKey>.<domain>)绕整条 ingress 链回环，省去域名解析/TLS/全链穿透。
const CS_HEALTHZ_GATEWAY_IP = "172.24.0.1"
const CS_HEALTHZ_HOST = "healthz.local"
const CS_HEALTHZ_TIMEOUT = 10 * 1000

// 定时任务间隔（毫秒）
const SCHEDULER_INTERVAL = 50 * 1000
const FAILED_SCHEDULER_INTERVAL = 10 * 1000

// envd /envs 接口配置
const ENVD_ENVS_URL = "http://localhost:49983/envs"
const ENVD_FETCH_TIMEOUT = 3000
const ENVD_CACHE_TTL = 60 * 1000

// envd /envs 响应缓存
let envdEnvsCache = null
let envdEnvsCacheTs = 0

/**
 * 判断 spaceKey 是否为 warm 池的临时 ID（warm 开头）。
 * warm 沙箱启动时塞入的 X_IDE_SPACE_KEY 是 warm-xxx 形式的临时 ID，
 * 被真实 space 认领（rebind）后进程环境变量不会更新，需从 envd 重新拉取真实 ID。
 */
function isWarmSpaceKey(spaceKey) {
  return typeof spaceKey === "string" && spaceKey.startsWith("warm-")
}

/**
 * 从 envd /envs 接口拉取环境变量（带缓存与超时，失败时静默返回空对象）
 * @param {boolean} forceRefresh 为 true 时跳过缓存强制刷新（如缓存中是 warm 临时 ID 时）
 */
async function getEnvsFromEnvd(forceRefresh = false) {
  const now = Date.now()
  if (!forceRefresh && envdEnvsCache && now - envdEnvsCacheTs < ENVD_CACHE_TTL) {
    return envdEnvsCache
  }

  try {
    const resp = await fetch(ENVD_ENVS_URL, {
      method: "GET",
      signal: AbortSignal.timeout(ENVD_FETCH_TIMEOUT),
    })
    if (!resp.ok) {
      console.warn(`[healthz] envd /envs returned non-ok status: ${resp.status}`)
      return {}
    }
    const data = await resp.json()
    envdEnvsCache = data && typeof data === "object" ? data : {}
    envdEnvsCacheTs = now
    return envdEnvsCache
  } catch (error) {
    console.warn(`[healthz] Failed to fetch envd /envs: ${error.message}`)
    return {}
  }
}

/**
 * 获取域名相关环境变量
 *
 * 返回的 isCS 用于区分 CS 沙箱与 AGS 沙箱：
 *   - CS 沙箱注入 X_IDE_SPACE_KEY；AGS/agent-runtime 沙箱只有 AGENT_RUNTIME_SANDBOX_ID。
 *   - 故 isCS 只看 X_IDE_SPACE_KEY 这一路来源（排除 warm 临时 ID），不能用下面已合并了
 *     AGENT_RUNTIME_SANDBOX_ID 的 spaceKey 判定（否则 AGS 也会被误判为 CS）。
 */
async function getEnvVars() {
  let domain = process.env.X_IDE_PREVIEW_DOMAIN || ""
  // spaceKey 优先级：X_IDE_SPACE_KEY > AGENT_RUNTIME_SANDBOX_ID（两者等价）
  let spaceKey = process.env.X_IDE_SPACE_KEY || process.env.AGENT_RUNTIME_SANDBOX_ID || ""
  let clusterType = process.env.X_IDE_CLUSTER_TYPE || ""

  // 单独跟踪 X_IDE_SPACE_KEY 来源（排除 warm 临时 ID）用于 CS/AGS 判定。
  let ideSpaceKey = process.env.X_IDE_SPACE_KEY || ""
  if (isWarmSpaceKey(ideSpaceKey)) {
    ideSpaceKey = ""
  }

  // warm 池沙箱：进程环境变量里的 spaceKey 是 warm-xxx 临时 ID，认领后不会更新，
  // 此时视为无效并从 envd 重新拉取真实 spaceKey。
  const spaceKeyIsWarm = isWarmSpaceKey(spaceKey)
  if (spaceKeyIsWarm) {
    spaceKey = ""
  }

  if (!domain || !spaceKey || !clusterType || !ideSpaceKey) {
    // spaceKey 为 warm 临时 ID 时强制刷新，避免命中缓存里的旧 warm 值
    const envdEnvs = await getEnvsFromEnvd(spaceKeyIsWarm)
    if (!domain) domain = envdEnvs.X_IDE_PREVIEW_DOMAIN || ""
    if (!spaceKey) {
      const envdSpaceKey = envdEnvs.X_IDE_SPACE_KEY || envdEnvs.AGENT_RUNTIME_SANDBOX_ID || ""
      // envd 返回的仍为 warm 临时 ID 时不采用，避免拿到错误的沙箱 ID
      spaceKey = isWarmSpaceKey(envdSpaceKey) ? "" : envdSpaceKey
    }
    if (!ideSpaceKey) {
      const envdIdeSpaceKey = envdEnvs.X_IDE_SPACE_KEY || ""
      ideSpaceKey = isWarmSpaceKey(envdIdeSpaceKey) ? "" : envdIdeSpaceKey
    }
    if (!clusterType) clusterType = envdEnvs.X_IDE_CLUSTER_TYPE || ""
  }

  // CS 沙箱：存在真实（非 warm）X_IDE_SPACE_KEY。
  const isCS = !!ideSpaceKey

  return { domain, spaceKey, clusterType, isCS }
}

/**
 * 健康检查接口
 */
export function healthzApi(_, res) {
  return res.json({
    status: "ok",
  })
}

/**
 * 注册接口 - 注册 requestId 和过期时间
 * POST /healthz/registry
 * Body: { requestId: string, expire: number (秒) }
 */
export function registryApi(req, res) {
  try {
    const { requestId, expire } = req.body

    if (!requestId) {
      return res.status(400).json({
        status: "error",
        message: "requestId is required",
      })
    }

    if (typeof expire !== "number" || expire <= 0) {
      return res.status(400).json({
        status: "error",
        message: "expire must be a positive number (seconds)",
      })
    }

    // 计算过期时间戳（毫秒）
    const expireTimeMs = Date.now() + expire * 1000
    // 秒级时间戳（用于返回）
    const expireTime = Math.floor(expireTimeMs / 1000)

    // 存入或更新 Map（内部使用毫秒）
    registryMap.set(requestId, expireTimeMs)

    console.log(`[healthz] Registered requestId: ${requestId}, expireTime: ${new Date(expireTimeMs).toISOString()}`)

    // 确保定时任务已启动
    startScheduler()

    return res.json({
      status: "ok",
      requestId,
      expireTime,
    })
  } catch (error) {
    console.error(`[healthz] Registry error: ${error.message}`)
    return res.status(500).json({
      status: "error",
      message: error.message,
    })
  }
}

/**
 * 取消接口 - 取消某个 requestId 或所有
 * POST /healthz/cancel
 * Body: { requestId?: string, cancelAll?: boolean }
 */
export function cancelApi(req, res) {
  try {
    const { requestId, cancelAll } = req.body

    if (cancelAll) {
      // 取消所有
      const count = registryMap.size
      registryMap.clear()
      console.log(`[healthz] Cancelled all ${count} registrations`)

      // 停止定时任务和保活进程
      stopScheduler()

      return res.json({
        status: "ok",
        message: `Cancelled all ${count} registrations`,
      })
    }

    if (!requestId) {
      return res.status(400).json({
        status: "error",
        message: "requestId or cancelAll is required",
      })
    }

    // 取消指定 requestId（无论是否存在都返回成功，支持幂等重试）
    if (registryMap.has(requestId)) {
      registryMap.delete(requestId)
      console.log(`[healthz] Cancelled requestId: ${requestId}`)

      // 如果 Map 为空，停止定时任务和保活进程
      if (registryMap.size === 0) {
        stopScheduler()
      }
    } else {
      console.log(`[healthz] RequestId not found, skip: ${requestId}`)
    }

    return res.json({
      status: "ok",
      message: `Cancelled requestId: ${requestId}`,
    })
  } catch (error) {
    console.error(`[healthz] Cancel error: ${error.message}`)
    return res.status(500).json({
      status: "error",
      message: error.message,
    })
  }
}

/**
 * 检查端口是否被占用
 */
function isPortInUse(port) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once("error", (err) => {
      if (err.code === "EADDRINUSE") {
        resolve(true)
      } else {
        resolve(false)
      }
    })
    server.once("listening", () => {
      server.close()
      resolve(false)
    })
    server.listen(port)
  })
}

/**
 * 检查保活进程是否存活
 */
function isKeepaliveProcessAlive() {
  if (!keepalivePid) return false
  try {
    process.kill(keepalivePid, 0)
    return true
  } catch {
    return false
  }
}

/**
 * 启动保活服务进程
 */
async function startKeepaliveProcess() {
  // 如果已存活则跳过
  if (isKeepaliveProcessAlive()) return true

  // 检查端口是否被占用
  const portInUse = await isPortInUse(KEEPALIVE_PORT)
  if (portInUse) {
    console.warn(`[healthz] Port ${KEEPALIVE_PORT} is already in use by another process, skip keepalive server`)
    return false
  }

  // 生成新的 UUID secret
  keepaliveSecret = randomUUID()

  const serverScript = path.join(__dirname, "keepalive-server.js")
  keepaliveProcess = spawn("node", [serverScript, String(KEEPALIVE_PORT), keepaliveSecret], {
    stdio: ["ignore", "pipe", "pipe"],
    detached: false,
  })

  keepalivePid = keepaliveProcess.pid
  console.log(
    `[healthz] Started keepalive server on port ${KEEPALIVE_PORT}, pid=${keepalivePid}, secret=${keepaliveSecret}`,
  )

  keepaliveProcess.stdout.on("data", (data) => {
    console.log(`[keepalive:stdout] ${data.toString().trim()}`)
  })

  keepaliveProcess.stderr.on("data", (data) => {
    console.error(`[keepalive:stderr] ${data.toString().trim()}`)
  })

  keepaliveProcess.on("exit", (code) => {
    console.log(`[healthz] Keepalive process exited with code ${code}`)
    keepaliveProcess = null
    keepalivePid = null
  })

  return true
}

/**
 * 停止保活服务进程
 */
function stopKeepaliveProcess() {
  if (keepalivePid && isKeepaliveProcessAlive()) {
    try {
      process.kill(keepalivePid, "SIGTERM")
      console.log(`[healthz] Killed keepalive process pid=${keepalivePid}`)
    } catch (error) {
      console.warn(`[healthz] Failed to kill keepalive process: ${error.message}`)
    }
  }
  keepaliveProcess = null
  keepalivePid = null
  keepaliveSecret = null
}

/**
 * 启动定时任务（延迟启动，不立即发送心跳）
 *
 * CS 沙箱走 healthz.local 回环，不需要 52025 保活进程；仅 AGS 沙箱才 spawn。
 * 因 isCS 需异步解析 env，这里不阻塞注册流程，保活进程的启动交由 runScheduledTask 惰性处理。
 */
async function startScheduler() {
  if (schedulerTimer) {
    return // 已经在运行
  }

  console.log("[healthz] Starting scheduler")

  // 延迟执行，第一次注册时不立即发送心跳。
  // 保活进程（仅 AGS 需要）在 runScheduledTask 内按 isCS 惰性拉起，避免在此阻塞注册。
  schedulerTimer = setTimeout(runScheduledTask, SCHEDULER_INTERVAL)
}

/**
 * 停止定时任务和保活进程
 */
function stopScheduler() {
  if (schedulerTimer) {
    clearTimeout(schedulerTimer)
    schedulerTimer = null
    console.log("[healthz] Stopped scheduler")
  }

  // 停止保活服务进程（CS 场景本就未启动，stopKeepaliveProcess 幂等无副作用）
  stopKeepaliveProcess()
}

/**
 * 定时任务：清理过期的 requestId，并发起心跳请求
 */
async function runScheduledTask() {
  let nextInterval = SCHEDULER_INTERVAL

  try {
    const now = Date.now()

    // 删除所有过期的 requestId（小于当前时间）
    for (const [requestId, expireTime] of registryMap.entries()) {
      if (expireTime < now) {
        registryMap.delete(requestId)
        console.log(`[healthz] Expired and removed requestId: ${requestId}`)
      }
    }

    // 如果 Map 为空，停止定时任务和保活进程
    if (registryMap.size === 0) {
      console.log("[healthz] No active registrations, stopping scheduler")
      stopScheduler()
      return
    }

    // 检查是否存在未过期的数据，如果有则发起心跳请求
    const hasActiveRegistrations = Array.from(registryMap.values()).some((expireTime) => expireTime > now)

    if (hasActiveRegistrations) {
      const { isCS } = await getEnvVars()

      // AGS 沙箱：心跳走 52025 完整域名，需确保保活进程存活，不存活则重新拉起。
      // CS 沙箱：走 healthz.local 回环，无需保活进程，跳过这段。
      if (!isCS && !isKeepaliveProcessAlive()) {
        console.warn("[healthz] Keepalive process not alive, restarting...")
        const started = await startKeepaliveProcess()
        if (!started) {
          console.warn("[healthz] Failed to start keepalive process, skipping heartbeat")
          nextInterval = FAILED_SCHEDULER_INTERVAL
          schedulerTimer = setTimeout(runScheduledTask, nextInterval)
          return
        }
        // 等待进程启动完成
        await new Promise((resolve) => setTimeout(resolve, 500))
      }

      try {
        await sendHeartbeatRequest()
      } catch (error) {
        console.error(`[healthz] Heartbeat request error: ${error.message}`)
        nextInterval = FAILED_SCHEDULER_INTERVAL
      }
    }
  } catch (error) {
    console.error(`[healthz] Scheduler task error: ${error.message}`)
    nextInterval = FAILED_SCHEDULER_INTERVAL
  }

  // 调度下一次执行
  schedulerTimer = setTimeout(runScheduledTask, nextInterval)
}

/**
 * CS 沙箱心跳：底层 http.request 直连网关 IP，Host 头声明 healthz.local。
 * 用 http.request 而非 fetch 的原因见 CS_HEALTHZ_* 常量注释（fetch 会吞掉自定义 Host 头）。
 */
function sendCSHeartbeatRequest() {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: CS_HEALTHZ_GATEWAY_IP,
        port: 80,
        path: "/",
        method: "GET",
        headers: { Host: CS_HEALTHZ_HOST },
        timeout: CS_HEALTHZ_TIMEOUT,
      },
      (res) => {
        // 排空 body 再判定，避免 socket 悬挂
        let body = ""
        res.on("data", (chunk) => {
          body += chunk
        })
        res.on("end", () => {
          if (res.statusCode >= 200 && res.statusCode < 400) {
            resolve()
          } else {
            reject(new Error(`HTTP ${res.statusCode}: ${body}`))
          }
        })
      },
    )
    req.on("timeout", () => {
      req.destroy(new Error("healthz loopback request timeout"))
    })
    req.on("error", reject)
    req.end()
  })
}

/**
 * 发起心跳请求
 *
 * CS 沙箱：直接访问 healthz.local（-> 172.24.0.1 bridge 网关 -> space-proxy-v2 回环到
 *          本沙箱 65213/healthz），省去完整域名解析/TLS/全 ingress 链穿透。
 * AGS 沙箱：保留原逻辑，经完整公网域名访问 52025 端口的 UUID 路径。
 */
async function sendHeartbeatRequest() {
  const { domain, spaceKey, clusterType, isCS } = await getEnvVars()

  // CS 沙箱：走 healthz.local 回环，不依赖 domain/spaceKey/keepaliveSecret。
  if (isCS) {
    await sendCSHeartbeatRequest()
    return
  }

  // AGS 沙箱：原有完整域名 + 52025 逻辑。
  if (!domain || !spaceKey) {
    console.warn("[healthz] Missing X_IDE_PREVIEW_DOMAIN or X_IDE_SPACE_KEY (env and envd both empty)")
    return
  }

  if (!keepaliveSecret) {
    console.warn("[healthz] Missing keepalive secret, keepalive server may not be running")
    return
  }

  // AGS 集群：域名默认拼 miniprogram 前缀，原沙箱 ID 和端口通过 header 透传；
  // 其他集群：保持 `<port>-<spaceKey>.e2b.<domain>` 原有形式
  const isAGS = clusterType.toUpperCase() === "AGS"
  let url
  const headers = {}
  if (isAGS) {
    url = `https://${AGS_HOST_PREFIX}.${domain}/${keepaliveSecret}`
    headers["x-sandbox-id"] = spaceKey
    headers["x-sandbox-port"] = String(KEEPALIVE_PORT)
  } else {
    url = `https://${KEEPALIVE_PORT}-${spaceKey}.e2b.${domain}/${keepaliveSecret}`
  }

  const response = await fetch(url, {
    method: "GET",
    headers,
    signal: AbortSignal.timeout(10000),
  })

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${await response.text()}`)
  }
}
