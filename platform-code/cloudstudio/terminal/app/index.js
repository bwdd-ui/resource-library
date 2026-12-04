const cors = require("cors")
const express = require("express")
const expressWs = require("express-ws")
const path = require("path")
const { runningCodeInfoKey, runningCodeHashKey, termInitCacheMessageKey } = require("./constants/term")
const { runCodeByFilename, runCodeByTerm } = require("./utils/command")
const EnvironmentService = require("./utils/environment")
const CloudStudioEnvironmentService = require("./utils/environment_cs")
const { scanPort, getPorts } = require("./utils/port")
const {
  getTerm,
  initTerminal,
  initAutoRunTerminal,
  getAutoRunTerm,
  initCharacter,
  initCharacterZsh,
  getAllAutoRunTerm,
} = require("./utils/pty")
const { termCacheMessageKey, checkImagesDone, checkTerminalStatus } = require("./utils/term")
const { parsePreviewYml, run, parseCloudStudioToml } = require("./utils/terminal")

const app = express()
const port = 65310
expressWs(app)
app.use(express.json())
const Result = {
  success: "success",
  portError: "portError",
  fileError: "fileError",
  error: "error",
}

const svc = new EnvironmentService()

const parseYmlAndRun = async (req, res) => {
  const { pid, port } = req.query
  const term = getTerm(pid)

  try {
    const { previewConfig, environmentService } = await parsePreviewYml()
    const { command } = run(previewConfig, term, port)

    if (command) {
      res.send({
        data: {
          status: Result.success,
          data: environmentService.getPreviewConfig(),
        },
      })
      res.end()
    }
  } catch (error) {
    term.write("echo 配置文件（preview.yml）有误，配置指引：https://cloudstudio.net/docs/guide/preview.html \n")
    res.send({
      data: {
        status: Result.fileError,
        data: error.message,
      },
    })
    res.end()
  }
}

const parseCloudStudioAndRun = async () => {
  const { cloudStudioConfig } = await parseCloudStudioToml()
  await Promise.all(
    cloudStudioConfig.app.map(async (app) => {
      const term = await initAutoRunTerminal(app.name)
      runCodeByTerm({ port: app.port, run: app.cmd }, term)
    }),
  )
}

const runCode = async (req, res) => {
  const { pid, filename, runHash, language } = req.query
  const term = getTerm(pid)
  term[runningCodeInfoKey] = {
    [runHash]: {},
    [runningCodeHashKey]: runHash,
  }
  const runContent = runCodeByFilename({ filename, language }, term)
  res.send({ data: { status: Result.success, data: runContent } })
  res.end()
}

app.ws("/socket/:pid", async (ws, req) => {
  const pid = req.params.pid
  const term = getTerm(pid)

  const sendTemMessage = () => {
    let temMessage = term[termInitCacheMessageKey]
    term[termInitCacheMessageKey] = ""
    // cache history message, 用于匹配用户输出rules，来做hint提示
    term[termCacheMessageKey] += temMessage
    ws.send(temMessage)
  }

  // ws初始化时机晚于term.init 在init处接收message；在此处和ws通信
  term?.on("data", function () {
    sendTemMessage()
  })

  // 兜底data回调不触发case，超时500ms后发送
  setTimeout(() => {
    sendTemMessage()
  }, 500)

  ws.on("message", (data) => {
    term.write(data)
  })

  ws.on("close", function (info) {
    // TODO @branhuang 后续优化为 前端发请求主动断开连接，delete termMap
    // term.kill()
    // delete termMap.pid
  })
})

app.get("/health", async (req, res) => {
  res.send({ status: "ok" })
  res.end()
})

app.get("/initTerminal", async (req, res) => {
  const { cols, rows, pid } = req.query
  // pid存在：ws断开重连
  const term = pid ? getTerm(pid) : await initTerminal(cols, rows)
  console.log(`init terminal, pid: ${term?.pid}`)
  res.send({ data: { status: Result.success, data: term?.pid } })
  res.end()
})

app.get("/terminal", async (req, res) => {
  await parseYmlAndRun(req, res)
})

app.get("/runCode", async (req, res) => {
  await runCode(req, res)
})

app.get("/checkPreviewPort", async (req, res) => {
  try {
    const { previewConfig } = await parsePreviewYml()
    await scanPort(previewConfig?.apps[0]?.port)
    res.send({ data: { status: Result.success } })
    res.end()
  } catch (error) {
    res.send({ data: { status: Result.error, message: error.message } })
    res.end()
  }
})

app.get("/resizeTerminal", async (req, res) => {
  const { pid, cols, rows } = req.query
  try {
    const term = getTerm(pid)
    const colsNumber = parseInt(cols)
    const rowsNumber = parseInt(rows)
    if (term) term.resize(colsNumber, rowsNumber)
    res.end()
  } catch (error) {
    res.send({ data: { status: Result.error, data: error.message } })
    res.end()
  }
})

app.get("/checkImages", async (req, res) => {
  const { pid } = req.query
  const term = getTerm(pid)
  const exist = (await svc.checkImagesExist()) || checkImagesDone(term)
  res.send({ data: exist })
})

app.get("/checkTerminalStatus", async (req, res) => checkTerminalStatus(req, res))

app.get("/previewImages", async (req, res) => {
  const images = await svc.previewImages()
  res.render("previewImages", { images })
})

app.get("/resetImages", async (req, res) => {
  const success = await svc.resetImages()
  res.send({ data: success })
})

app.get("/getPreviewYml", async (req, res) => {
  try {
    const { previewConfig } = await parsePreviewYml()
    res.send({ data: { status: Result.success, data: previewConfig?.apps } })
  } catch (error) {
    res.send({ data: { status: Result.error, message: error.message } })
  }
  res.end()
})

app.get("/getPorts", async (req, res) => {
  const ports = await getPorts(req, res)
  res.send({ data: { status: Result.success, data: ports } })
  res.end()
})

// spacelet v2 双盘场景：terminal 服务在系统盘、pivot_root 切根之前由 supervisord 启动，
// 启动时 /workspace/.cloudstudio 尚不存在，首跑 parseCloudStudioAndRun 会 no-op。
// 切根完成后由 api 服务（分发中心）调用本接口重跑自启动：此时 /workspace 已解析到用户盘、
// 配置文件就绪。无参，内部直接复用 parseCloudStudioAndRun。
app.post("/reloadAutoRun", async (req, res) => {
  try {
    await parseCloudStudioAndRun()
    res.send({ data: { status: Result.success } })
  } catch (error) {
    // .cloudstudio 不存在等：非致命，返回错误信息但记录日志
    console.error("[reloadAutoRun] failed:", error?.message)
    res.send({ data: { status: Result.error, message: error?.message } })
  }
})

app.get("/getAutoRunLog", async (req, res) => {
  const { name, delay } = req.query
  try {
    // 模拟异步操作，可替换为实际异步逻辑
    await new Promise((resolve) => setTimeout(resolve, delay ?? 1000))
    let result = {}
    if (name) {
      const newTerm = getAutoRunTerm(name)
      if (!newTerm) {
        return res.status(200).json({
          status: "error",
          message: `Term '${name}' not found or missing data`,
        })
      }
      result[name] = newTerm[termInitCacheMessageKey]
        .split("\n")
        .filter((line) => !(line.includes(initCharacter) || line.includes(initCharacterZsh)))
        .join("\n")
    } else {
      const termsObj = getAllAutoRunTerm()
      // 遍历对象属性
      Object.entries(termsObj).forEach(([termName, term]) => {
        result[termName] = term[termInitCacheMessageKey]
          .split("\n")
          .filter((line) => !(line.includes(initCharacter) || line.includes(initCharacterZsh)))
          .join("\n")
      })
    }
    res.status(200).json({
      status: "success",
      data: result,
    })
  } catch (error) {
    console.error("Error processing request:", error)
    res.status(200).json({
      status: "error",
      message: error.message || "Internal server error",
    })
  }
})

app.post("/replaceCloudStudioConfig", async (req, res) => {
  try {
    const { app: apps, restart = true, targetPath = "workspace" } = req.body

    // 验证输入
    if (!Array.isArray(apps)) {
      return res.status(400).json({
        status: "error",
        message: 'Invalid input: "apps" must be an array',
      })
    }

    // 验证 targetPath 参数
    if (targetPath !== "workspace" && targetPath !== "etc") {
      return res.status(400).json({
        status: "error",
        message: 'Invalid targetPath: must be "workspace" or "etc"',
      })
    }

    // 验证每个应用对象
    const validationErrors = []
    const validApps = apps.every((app, index) => {
      // 基本属性存在性检查
      if (!app) {
        validationErrors.push(`apps[${index}] is undefined or null`)
        return false
      }
      // 名称验证
      if (typeof app.name !== "string" || app.name.trim() === "") {
        validationErrors.push(`apps[${index}].name must be a non-empty string`)
        return false
      }
      // 端口验证
      if (typeof app.port !== "number") {
        validationErrors.push(`apps[${index}].port must be a number`)
        return false
      }
      // 端口范围验证 (2000-60000)
      if (app.port < 2000 || app.port > 60000) {
        validationErrors.push(`apps[${index}].port must be between 2000 and 60000 (received ${app.port})`)
        return false
      }
      // 命令验证
      if (typeof app.cmd !== "string" || app.cmd.trim() === "") {
        validationErrors.push(`apps[${index}].cmd must be a non-empty string`)
        return false
      }

      return true
    })

    // 处理验证错误
    if (!validApps || validationErrors.length > 0) {
      return res.status(400).json({
        status: "validation_error",
        message: "One or more applications have invalid configuration",
        error: validationErrors,
      })
    }
    const environmentService = new CloudStudioEnvironmentService()
    const overwrite = await environmentService.generateTomlFromApps(apps, targetPath)
    console.log(overwrite)
    if (restart) {
      // 杀掉所有旧的 terminal
      const oldTerms = getAllAutoRunTerm()
      if (oldTerms && Object.keys(oldTerms).length > 0) {
        Object.values(oldTerms).forEach((term) => {
          term.kill()
        })
      }

      // 重新启动所有应用
      await Promise.all(
        apps.map(async (app) => {
          try {
            const term = await initAutoRunTerminal(app.name)
            runCodeByTerm({ port: app.port, run: app.cmd }, term)
            console.log(`Successfully restarted app: ${app.name}`)
          } catch (error) {
            console.error(`Failed to restart app ${app.name}:`, error)
          }
        }),
      )
    }
    // 成功响应
    return res.status(200).json({
      status: "success",
    })
  } catch (error) {
    console.error("Error generating TOML:", error)
    return res.status(200).json({
      status: "error",
      message: "Internal server error",
      error: [error.message],
    })
  }
})

// 设置模板引擎
app.set("view engine", "ejs")
app.set("views", path.join(__dirname, "views"))

// 设置静态文件目录
app.use(express.static(svc.imageDirPath))

// 中间件配置
app.use(cors())

app.listen(port, "0.0.0.0", async () => {
  console.log("terminal started!")
  parseCloudStudioAndRun().catch((err) => {
    console.error("Auto-run failed:", err)
  })
})
