const express = require("express")
const expressWs = require("express-ws")
const http = require("http")
const { pathProxy } = require("./lib/pathProxy")

const app = express()
expressWs(app)
app.disable("x-powered-by")

const PathReg = /^\/proxy\/(\d+)(\/.*)?$/
const server = http.createServer(app)

// 代理路由- Upgrade (WebSocket) 处理逻辑
server.on("upgrade", (request, socket, head) => {
  // 只处理以/proxy/开头的路径
  if (request.url.startsWith("/proxy/")) {
    // pathProxy.wsProxy 现在是 async(内部有 waitPortReady), 需要显式 catch, 避免
    // unhandledRejection 让进程崩溃(node >=15 默认行为).
    Promise.resolve(pathProxy.wsProxy(request, socket, head)).catch((err) => {
      console.error("wsProxy unexpected error:", err && err.message)
      try {
        socket.destroy()
      } catch (_) {
        /* ignore */
      }
    })
  } else {
    socket.destroy()
  }
})

// 代理路由 - HTTP 请求
app.all(PathReg, (req, res) => {
  console.log(`Proxying HTTP to ${req.path}`)
  // pathProxy.proxy 现在是 async(内部有 waitPortReady), 需要显式 catch, 否则
  // express 5 之前的版本不会自动 forward Promise rejection 到 error middleware.
  Promise.resolve(pathProxy.proxy(req, res)).catch((err) => {
    console.error("pathProxy unexpected error:", err && err.message)
    if (!res.headersSent) {
      res.status(500).send((err && err.message) || "proxy error")
    }
  })
})

// 启动服务器
const PORT = process.env._CLOUD_STUDIO_WORKSPACE_API_LISTEN_PORT || 65216
server.listen(PORT, () => {
  console.log(`Proxy server running on port ${PORT}`)
})
