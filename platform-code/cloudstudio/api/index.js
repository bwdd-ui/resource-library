#!/usr/bin/env node

import express from "express"
import fileUpload from "express-fileupload"
import { consoleOpts } from "./config/config.js"
import "./config/env.js" // 加载环境变量
import { getCodebuddyConversations, getConversationMessages } from "./lib/codebuddy-api.js"
import { consoleApi, consoleSSEApi } from "./lib/console.js"
import { filesystem } from "./lib/fs.js"
import { healthzApi, registryApi, cancelApi } from "./lib/healthz.js"
import { getTablesApi, getTableDataApi } from "./lib/mysql-api.js"
import { getCatalogConfig, submissionApi } from "./lib/oj.js"
import { checkPortApi, checkServiceReadyApi, getPortConfig, replacePortConfig } from "./lib/port.js"
import { getTablesApi as getTablesApiPg, getTableDataApi as getTableDataApiPg } from "./lib/postgresql-api.js"
import { getSystemInfo } from "./lib/systeminfo.js"
import { uploadApi, previewApi, memberApi, getConfigApi } from "./lib/wx-miniprogram/api.js"
import { initWithConfigApi } from "./lib/envd-api.js"
import { beforeAttachCallbackApi, attachedCallbackApi } from "./lib/spacelet.js"

// 启动 HTTP 服务器
const app = express()
app.use((err, _1, res, _2) => {
  console.error(err.stack)
  res.status(500)
  res.contentType("application/json")
  res.send({
    message: "Internal Server Error",
  })
})
app.use(express.json())
app.use(
  "/filesystem",
  fileUpload({
    createParentPath: true,
    uriDecodeFileNames: true,
    safeFileNames: false,
    useTempFiles: false, // 先不用临时文件，会存在大文件内存/磁盘占用问题
  }),
)
app.use("/filesystem", filesystem)

app.post("/console", consoleApi(consoleOpts))
app.post("/console/sse", consoleSSEApi(consoleOpts))
app.get("/healthz", healthzApi)
app.post("/healthz/registry", registryApi)
app.post("/healthz/cancel", cancelApi)
app.get("/ports/config", getPortConfig)
app.post("/ports/config", replacePortConfig)
app.get("/ports/service-ready", checkServiceReadyApi)
app.get("/ports/:port", checkPortApi)
app.get("/oj/catalog", getCatalogConfig)
app.get("/oj/submission", submissionApi)
app.get("/systeminfo", getSystemInfo)
app.get("/db/mysql/tables", getTablesApi)
app.get("/db/mysql/table/:tableName", getTableDataApi)
app.get("/db/postgresql/tables", getTablesApiPg)
app.get("/db/postgresql/table/:tableName", getTableDataApiPg)

// 获取codebuddy会话列表
app.get("/codebuddy/conversations", getCodebuddyConversations)

// 获取单个会话的对话记录
app.get("/codebuddy/conversations/:conversationId", getConversationMessages)

// 微信小程序部署 API
app.get("/wx-miniprogram/config", getConfigApi)
app.post("/wx-miniprogram/upload", uploadApi)
app.post("/wx-miniprogram/preview", previewApi)
app.post("/wx-miniprogram/member", memberApi)

// envd 合并初始化接口
app.post("/envd/init-with-config", initWithConfigApi)

// spacelet v2 认领沙箱两阶段回调：
// - 切根前 before-attach（与挂盘并行、spacelet 等待完成）：更新 process.env + 写 envd
// - 切根后 attached（spacelet 异步 fire-and-forget）：重跑 terminal 自启动
app.post("/spacelet/before-attach", beforeAttachCallbackApi)
app.post("/spacelet/attached", attachedCallbackApi)

const port = process.env._CLOUD_STUDIO_WORKSPACE_API_LISTEN_PORT || 65213
app.listen(port, () => {
  console.log(`listen Server at: ${port}`)
})
