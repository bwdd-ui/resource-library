const httpProxy = require("http-proxy")
const { getTargetHost } = require("./targetHost")
const { waitPortReady, isRegisteredPort } = require("./waitPortReady")

const PathReg = /^\/proxy\/(\d+)(\/.*)?$/

// 代理配置
const proxy = httpProxy.createProxyServer({
  xfwd: true, // 启用X-Forwarded-*头
})

// 错误处理
proxy.on("error", (err, req, res) => {
  console.error("Proxy error:", err.message)
  if (res && !res.headersSent) {
    res.status(500).send(err.message)
  }
})

proxy.on("proxyReq", (proxyReq, req) => {
  // 强制覆盖 X-Forwarded-Proto 头
  proxyReq.setHeader("x-forwarded-proto", "https")
})

// 全局开关: LOCAL_PROXY_WAIT_PORT_READY=0 可关闭"等端口就绪"行为, 回到老语义.
// 默认启用, 因为对已就绪端口只增加<5ms tcp connect, 对未就绪端口才阻塞.
const WAIT_ENABLED = process.env.LOCAL_PROXY_WAIT_PORT_READY !== "0"

// 用 Number.isFinite 校验, 避免 Number("") / NaN / 负数误触发默认值,
// 同时允许显式设 0 表示"禁用等待"(与 WAIT_ENABLED=0 语义等价, 但更细粒度).
function envDeadline(name, defaultMs) {
  const raw = process.env[name]
  if (raw === undefined || raw === "") return defaultMs
  const n = Number(raw)
  return Number.isFinite(n) && n >= 0 ? n : defaultMs
}
const WAIT_DEADLINE_MS = envDeadline("LOCAL_PROXY_WAIT_DEADLINE_MS", 30_000)
// WebSocket 场景等待时间收紧, 避免 hold 住浏览器/客户端太久
const WS_WAIT_DEADLINE_MS = envDeadline("LOCAL_PROXY_WS_WAIT_DEADLINE_MS", 5_000)

// 把原生 socket 上直接写 HTTP 响应 (Upgrade 请求握手还没完成, ws.close 不可用).
function writeSocketHttpResponse(socket, statusCode, statusText, body) {
  try {
    const bodyStr = body || ""
    const bodyBuf = Buffer.from(bodyStr, "utf8")
    socket.write(
      `HTTP/1.1 ${statusCode} ${statusText}\r\n` +
        `Content-Type: text/plain; charset=utf-8\r\n` +
        `Content-Length: ${bodyBuf.length}\r\n` +
        `Connection: close\r\n\r\n`,
    )
    if (bodyBuf.length > 0) socket.write(bodyBuf)
  } catch (_) {
    /* socket 可能已经关了,忽略写入错误 */
  }
  try {
    socket.destroy()
  } catch (_) {
    /* ignore */
  }
}

// 路径代理处理函数
const pathProxy = {
  // HTTP/HTTPS代理
  //
  // 反代前先等 localhost:{port} TCP 就绪. 这解决"沙箱起来了但 .cloudstudio 拉起的
  // 用户 app 还在冷启动、端口未bind"导致的 ECONNREFUSED 短路失败.
  //
  // 语义:
  //   - 端口已就绪 → 快路径, tcp connect 命中即反代, 增加 <5ms;
  //   - 端口未在 .cloudstudio 里声明 → 保持老语义(不等), 快速失败;
  //   - 端口已声明但未就绪 → 300ms 轮询等最多 15s, 命中即反代, 超时返 504;
  //   - LOCAL_PROXY_WAIT_PORT_READY=0 → 完全绕过等待, 回到老实现.
  proxy: async (req, res, options = {}) => {
    const matches = req.path.match(PathReg)
    if (!matches) {
      return res.status(400).send("Invalid proxy path")
    }

    const port = matches[1]
    const host = getTargetHost(port)

    if (WAIT_ENABLED && WAIT_DEADLINE_MS > 0) {
      // 等待期间若客户端断开, 后续 res.status(504).json() 会抛 ERR_STREAM_WRITE_AFTER_END.
      // 挂 aborted 监听把标记打上, 等待结束再检查.
      let clientAborted = false
      const onAborted = () => {
        clientAborted = true
      }
      req.once("aborted", onAborted)
      req.once("close", onAborted)

      const ready = await waitPortReady(port, host, {
        deadlineMs: WAIT_DEADLINE_MS,
      })

      req.removeListener("aborted", onAborted)
      req.removeListener("close", onAborted)

      // 客户端已断开 / 响应已写出, 直接放弃 (避免 write after end).
      if (clientAborted || res.writableEnded || res.headersSent) {
        return
      }

      if (!ready) {
        // 未就绪的路径分两种:
        //  1) 端口注册在 .cloudstudio 里 → 是"服务本该起来但没起", 返 504
        //     (语义清晰, 让上游能识别"上游未就绪"而不是"上游异常");
        //  2) 端口未注册 → 用户瞎打的野端口, 保持老语义, fallthrough 到 http-proxy,
        //     让它抛 ECONNREFUSED 500 —— 用户直接看到"打错端口"更好排查.
        if (isRegisteredPort(port)) {
          console.warn(
            `waitPortReady timeout: port=${port} host=${host} deadline=${WAIT_DEADLINE_MS}ms path=${req.path}`,
          )
          return res.status(504).json({
            code: 504,
            msg: `service on port ${port} not ready after ${WAIT_DEADLINE_MS}ms`,
          })
        }
        // 未注册: 不干预, 让下面 proxy.web 走原逻辑
      }
    }

    // 正确构建目标路径
    const targetPath = req.originalUrl.replace(`/proxy/${port}`, "")
    const targetHost = `http://${host}:${port}`
    const target = targetHost + targetPath
    proxy.web(req, res, {
      target,
      secure: false, // 不验证SSL证书
      ignorePath: true, // 忽略路径
    })
  },

  // WebSocket代理
  //
  // Upgrade 阶段拿到的 socket 是原生 net.Socket, 三次握手已完成但WebSocket 握手
  // 还没建立, 因此不能用 ws.close() (那是 ws 库封装的成品). 用 HTTP 响应行+
  // socket.destroy() 通知客户端"服务未就绪, 可重试".
  //
  // 挂 error 监听器: 等待期间客户端可能断开, socket 上的 error 事件若无监听
  // 会成为uncaughtException 让整个 local-proxy 进程崩溃.
  wsProxy: async (request, socket, head) => {
    // 立刻挂 error/close 监听, 避免等待期间 socket 出错让进程崩溃.
    let socketClosed = false
    const onSocketError = (err) => {
      socketClosed = true
      console.warn("wsProxy socket error during wait:", err && err.message)
    }
    const onSocketClose = () => {
      socketClosed = true
    }
    socket.on("error", onSocketError)
    socket.once("close", onSocketClose)

    try {
      const originPath = request.url.split("?")[0]
      const matches = originPath.match(PathReg)
      if (!matches) {
        console.error("Invalid WebSocket proxy path")
        return writeSocketHttpResponse(socket, 400, "Bad Request", "Invalid proxy path")
      }

      const port = matches[1]
      const host = getTargetHost(port)

      if (WAIT_ENABLED && WS_WAIT_DEADLINE_MS > 0) {
        const ready = await waitPortReady(port, host, {
          deadlineMs: WS_WAIT_DEADLINE_MS,
        })
        // 等待期间客户端断开: 什么都别写, 直接返回.
        if (socketClosed) return
        if (!ready) {
          // 与 HTTP 分支一致的语义: 注册端口未就绪 → 503; 未注册端口 fallthrough
          // 让 proxy.ws 走老逻辑 —— 上游连不上会立刻触发 http-proxy 内部错误,
          // client拿到 socket close, 与老版对齐.
          if (isRegisteredPort(port)) {
            console.warn(`wsProxy waitPortReady timeout: port=${port} host=${host} deadline=${WS_WAIT_DEADLINE_MS}ms`)
            return writeSocketHttpResponse(
              socket,
              503,
              "Service Unavailable",
              `service on port ${port} not ready after ${WS_WAIT_DEADLINE_MS}ms`,
            )
          }
        }
      }

      if (socketClosed) return

      const targetPath = request.url.replace(`/proxy/${port}`, "")
      const targetHost = `http://${host}:${port}`
      const target = targetHost + targetPath

      // 交给 http-proxy 之前把 error/close 监听器摘掉, http-proxy 会自行接管
      // socket 生命周期. 保留可能重复挂监听器, 触发 MaxListenersExceededWarning.
      socket.removeListener("error", onSocketError)
      socket.removeListener("close", onSocketClose)

      proxy.ws(request, socket, head, {
        target,
        secure: false, // 不验证SSL证书
        ignorePath: true,
      })
    } catch (err) {
      // 兜底, 理论上 wait/proxy.ws 内部错误都被 http-proxy 的 error event兜住,
      // 但保底一层, 避免 async 未捕获 rejection 破坏 index.js 的 catch 兜底.
      console.error("wsProxy unexpected error:", err && err.message)
      socket.removeListener("error", onSocketError)
      socket.removeListener("close", onSocketClose)
      if (!socketClosed) {
        try {
          socket.destroy()
        } catch (_) {
          /* ignore */
        }
      }
    }
  },
}

module.exports = {
  pathProxy,
}
