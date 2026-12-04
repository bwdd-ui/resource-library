#!/usr/bin/env node
// 独立保活 HTTP 服务
// 用法: node keepalive-server.js <port> <secret>
// 只响应 GET /<secret> 返回 200，其他路径返回 404

import http from "http"

const [, , port, secret] = process.argv

if (!port || !secret) {
  console.error("[keepalive] Usage: node keepalive-server.js <port> <secret>")
  process.exit(1)
}

const server = http.createServer((req, res) => {
  if (req.method === "GET" && req.url === `/${secret}`) {
    res.writeHead(200, { "Content-Type": "application/json" })
    res.end(JSON.stringify({ status: "ok" }))
  } else {
    res.writeHead(404)
    res.end()
  }
})

server.listen(Number(port), () => {
  console.log(`[keepalive] listening on port ${port}`)
})
