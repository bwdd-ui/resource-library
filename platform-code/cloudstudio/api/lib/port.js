import fs from "fs"
import fsPromises from "fs/promises"
import net from "net"
import path from "path"
import toml from "@iarna/toml"
import { z } from "zod"
import { VSCODE_PORT, ensureVscodeStarted } from "./vscode.js"

// Define Zod schemas for validation
const GetPortArgumentsSchema = z.object({
  port: z.number().min(1).max(65535),
})

const portStatusCache = new Map()

// .cloudstudio TOML 文件路径
const CLOUD_STUDIO_CONFIG_PATH = "/workspace/.cloudstudio"

// 合法的服务类型
const VALID_SERVICE_TYPES = ["share", "genie"]

// 业务服务就绪检测接口
export async function checkServiceReadyApi(req, res) {
  const serviceType = req.query.type
  const portStr = req.query.port

  // 1. 参数校验
  if (!serviceType || !VALID_SERVICE_TYPES.includes(serviceType)) {
    return res.status(400).json({
      message: "Invalid Arguments",
      details: [`type must be one of: ${VALID_SERVICE_TYPES.join(", ")}`],
    })
  }

  const port = parseInt(portStr)
  if (!port || port < 1 || port > 65535) {
    return res.status(400).json({
      message: "Invalid Arguments",
      details: [`port ${portStr} is invalid`],
    })
  }

  // 2. 检查当前端口是否已启动
  const portReady = await checkPortOptimized(port)
  if (!portReady) {
    return res.status(404).json({ error: "Port Not Found" })
  }

  // 3. 读取并解析 .cloudstudio TOML 文件中的端口
  const appPorts = await parseCloudStudioPorts()
  if (appPorts.length === 0) {
    // 没有 .cloudstudio 文件或没有定义 app，仅当前端口就绪即可
    return res.status(200).json({ status: "Ready" })
  }

  // 4. 检查 TOML 中所有 app 端口是否已启动
  for (const appPort of appPorts) {
    const ready = await checkPortOptimized(appPort)
    if (!ready) {
      return res.status(404).json({ error: "Port Not Found" })
    }
  }

  return res.status(200).json({ status: "Ready" })
}

// 解析 .cloudstudio TOML 文件中定义的所有 app 端口
async function parseCloudStudioPorts() {
  const ports = new Set()
  try {
    const content = await fsPromises.readFile(CLOUD_STUDIO_CONFIG_PATH, "utf8")
    const config = toml.parse(content)
    if (Array.isArray(config.app)) {
      for (const app of config.app) {
        if (typeof app.port === "number" && app.port > 0 && app.port <= 65535) {
          ports.add(app.port)
        }
      }
    }
  } catch (e) {
    // 文件不存在或解析失败，返回空数组
  }
  return [...ports]
}

export async function checkPortApi(req, res) {
  const port = parseInt(req.params.port)
  if (!port) {
    return res.status(400).json({
      message: "Invalid Arguments",
      details: [`port ${req.params.port} is in valid`],
    })
  }
  const parsed = GetPortArgumentsSchema.safeParse({
    port,
  })
  if (!parsed.success) {
    return res.status(400).json({
      message: "Invalid Arguments",
      detail: parsed.error.errors,
    })
  }
  if (port === 65213) {
    return res.status(200).json({
      status: "Listen",
      protocol: "TCP",
    })
  }
  const success = await checkPortOptimized(port)
  if (success) {
    if (port === 65215) {
      if (await checkPortOptimized(65214)) {
        return res.status(200).json({
          status: "Listen",
          protocol: "TCP",
        })
      }
    } else {
      return res.status(200).json({
        status: "Listen",
        protocol: "TCP",
      })
    }
  }
  // vs-code 采用按需启动：探测到编辑器端口未监听时，触发 supervisor 拉起 vs-code。
  // 不阻塞本次响应，前端会持续轮询，vs-code 就绪后下次探测即返回 Listen。
  if (port === VSCODE_PORT) {
    ensureVscodeStarted()
  }
  return res.status(404).json({
    error: "Port Not Found",
  })
}

// 实测在工作空间中 20000 次 0.1s 完成，远超其他任何方式一到两个数量级，包括但不限于 ss、lsof、读取 /proc/net/tcp
async function isPortListening(port) {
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
    server.listen(port, "127.0.0.1")
  })
}

function checkPortByConnection(port, host = "127.0.0.1", timeout = 200) {
  return new Promise((resolve) => {
    // 创建TCP客户端
    const client = net.createConnection({ host, port }, () => {
      // 连接成功，端口正常启动
      client.destroy() // 关闭连接
      resolve(true)
    })

    // 连接错误处理
    client.on("error", () => {
      resolve(false)
    })

    // 超时处理
    client.setTimeout(timeout, () => {
      client.destroy()
      resolve(false)
    })
  })
}

async function checkPortOptimized(port, host = "127.0.0.1", timeout = 200) {
  // 65225 (cbc.d/ACP) 会 crash-loop，状态易变，禁止缓存，每次实时探测
  if (port === 65225) {
    return await isPortListening(port)
  }

  // 先检查缓存，如果存在则直接返回
  if (portStatusCache.has(port)) {
    return portStatusCache.get(port)
  }

  let isListening
  if (port !== 65214) {
    isListening = await isPortListening(port)
  } else {
    isListening = await checkPortByConnection(port, host, timeout)
  }

  if (isListening) {
    if (port > 60000) {
      portStatusCache.set(port, true)
    }
    return true
  }
  return false
}

// 默认配置
const DEFAULT_CONFIG = {
  portsList: [],
}

const CONFIG_FILE = path.join("/run/cloudstudio/.port.config.json")

// 读取配置文件
function readConfig() {
  try {
    const data = fs.readFileSync(CONFIG_FILE, "utf8")
    return JSON.parse(data)
  } catch (error) {
    // 文件不存在或出错时返回默认配置
    return DEFAULT_CONFIG
  }
}

async function writeConfig(data) {
  await fsPromises.writeFile(
    CONFIG_FILE,
    JSON.stringify(data, null, 2), // 添加格式化
    { encoding: "utf8" },
  )
}

export async function getPortConfig(req, res) {
  try {
    const config = await readConfig()
    return res.json(config)
  } catch (error) {
    return res.status(500).json({ error: "获取配置失败" })
  }
}

export async function replacePortConfig(req, res) {
  try {
    // 验证请求体
    const { portsList } = req.body
    if (!portsList || !Array.isArray(portsList)) {
      return res.status(400).json({ error: "portslist 字段必须是数组" })
    }

    // 处理每个端口配置
    const processedPorts = portsList.map((portItem) => {
      // 验证 port 字段
      if (!portItem.port || typeof portItem.port !== "number") {
        throw new Error("每个端口配置必须包含数字类型的 port 字段")
      }

      // 设置默认值
      return {
        port: portItem.port,
        permission: portItem.permission || "public",
      }
    })

    // 保存配置
    const config = { portsList: processedPorts }
    await writeConfig(config)

    res.json({ message: "success" })
  } catch (error) {
    console.error(error)
    res.status(400).json({ error: error.message || "fail" })
  }
}
