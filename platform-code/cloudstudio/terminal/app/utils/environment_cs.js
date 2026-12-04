const toml = require("@iarna/toml")
const fs = require("fs/promises")
const path = require("path")

class cloudStudioEnvironmentService {
  workDir
  accessToken
  spaceKey
  cloudStudioAutoRunPath
  apiPath
  previewHost
  imageDirPath

  cloudStudioAutoRunPathExist
  cloudStudioConfig

  get protocol() {
    return new URL(this.apiPath).protocol
  }

  constructor() {
    const env = process.env
    this.workDir = env["IDE_WORK_DIR"] ?? path.join(__dirname, "../")
    // 原有路径：/workspace/.cloudstudio
    this.cloudStudioAutoRunPath = path.join(this.workDir, "/.cloudstudio")
    // 新路径：/etc/cloudstudio/.cloudstudio
    this.etcCloudStudioAutoRunPath = "/etc/cloudstudio/.cloudstudio"
    this.accessToken = env["X_IDE_ACCESS_TOKEN"] ?? ""
    this.spaceKey = env["X_IDE_SPACE_KEY"] ?? ""
    this.apiPath = env["X_IDE_API_ORIGIN"] ?? ""
    this.previewHost = env["IDE_APP_ACCESS_URL_DOMAIN"] ?? ""
  }

  async checkCloudStudioAutoRunPathExist() {
    const workspaceExists = await fs
      .access(this.cloudStudioAutoRunPath)
      .then(() => true)
      .catch(() => false)
    const etcExists = await fs
      .access(this.etcCloudStudioAutoRunPath)
      .then(() => true)
      .catch(() => false)

    this.cloudStudioAutoRunPathExist = workspaceExists
    this.etcCloudStudioAutoRunPathExist = etcExists

    return {
      workspace: workspaceExists,
      etc: etcExists,
    }
  }

  async parseCloudStudioAutoRunToml() {
    if (this.cloudStudioAutoRunPathExist === undefined) {
      await this.checkCloudStudioAutoRunPathExist()
    }

    // 读取并解析两个路径的配置
    const configs = []

    // 优先读取 workspace 路径
    if (this.cloudStudioAutoRunPathExist) {
      try {
        const fileContent = await fs.readFile(this.cloudStudioAutoRunPath, "utf8")
        const config = toml.parse(fileContent)
        if (Array.isArray(config.app)) {
          configs.push(...config.app)
        }
      } catch (error) {
        console.error(`读取 ${this.cloudStudioAutoRunPath} 失败:`, error)
      }
    }

    // 然后读取 etc 路径
    if (this.etcCloudStudioAutoRunPathExist) {
      try {
        const fileContent = await fs.readFile(this.etcCloudStudioAutoRunPath, "utf8")
        const config = toml.parse(fileContent)
        if (Array.isArray(config.app)) {
          configs.push(...config.app)
        }
      } catch (error) {
        console.error(`读取 ${this.etcCloudStudioAutoRunPath} 失败:`, error)
      }
    }

    // 如果两个路径都不存在
    if (configs.length === 0) {
      return null
    }

    // 合并配置
    const cloudStudioConfig = { app: configs }

    // 增强字段校验
    for (const app of cloudStudioConfig.app) {
      // 必填字段检查
      const requiredFields = ["name", "cmd", "port"]
      for (const field of requiredFields) {
        if (app[field] === undefined) {
          throw new Error(`应用缺少必要字段 '${field}'`)
        }
      }

      // 端口范围检查
      if (typeof app.port !== "number" || app.port < 2000 || app.port > 60000) {
        throw new Error(`应用 ${app.name} 的端口 ${app.port} 无效`)
      }

      // 处理路径 (基于项目根目录 this.workDir)
      const baseDir = this.workDir
      app.root = app.root ? path.resolve(baseDir, app.root) : baseDir
    }

    this.cloudStudioConfig = cloudStudioConfig
    return cloudStudioConfig
  }

  async generateTomlFromApps(apps, targetPath = "workspace") {
    // 验证输入参数
    if (!Array.isArray(apps)) {
      throw new TypeError("Invalid input: apps must be an array")
    }

    // 验证每个应用配置
    const validationErrors = apps
      .map((app, index) => {
        const errors = []

        // 名称验证
        if (!app?.name) {
          errors.push(`apps[${index}].name is required`)
        } else if (typeof app.name !== "string") {
          errors.push(`apps[${index}].name must be a string`)
        }

        // 端口验证
        if (typeof app.port !== "number") {
          errors.push(`apps[${index}].port must be a number`)
        } else if (app.port < 2000 || app.port > 60000) {
          errors.push(`apps[${index}].port must be between 2000 and 60000`)
        }

        // 命令验证
        if (!app?.cmd) {
          errors.push(`apps[${index}].cmd is required`)
        } else if (typeof app.cmd !== "string") {
          errors.push(`apps[${index}].cmd must be a string`)
        }

        return errors
      })
      .flat()

    if (validationErrors.length > 0) {
      throw new Error(`Validation failed: ${validationErrors.join("; ")}`)
    }

    // 根据 targetPath 参数选择写入路径
    let filePath
    let fileExists

    if (targetPath === "etc") {
      filePath = this.etcCloudStudioAutoRunPath
      fileExists = this.etcCloudStudioAutoRunPathExist

      // 确保 /etc/cloudstudio 目录存在
      const dirPath = path.dirname(filePath)
      try {
        await fs.access(dirPath)
      } catch (error) {
        // 目录不存在，创建目录
        await fs.mkdir(dirPath, { recursive: true })
      }
    } else {
      filePath = this.cloudStudioAutoRunPath
      fileExists = this.cloudStudioAutoRunPathExist
    }

    // 构建TOML结构
    const tomlContent = toml.stringify({
      app: apps.map(({ name, port, cmd }) => ({
        name: name.trim(),
        port: Number(port),
        cmd: cmd.trim(),
      })),
    })

    // 写入文件
    try {
      await fs.writeFile(filePath, tomlContent, "utf8")
      return fileExists
    } catch (error) {
      throw new Error(`File write failed: ${error.message}`)
    }
  }
}

module.exports = cloudStudioEnvironmentService
