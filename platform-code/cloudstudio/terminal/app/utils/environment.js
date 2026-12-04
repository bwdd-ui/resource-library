const fs = require("fs/promises")
const yaml = require("js-yaml")
const path = require("path")

const previewToken = "ixdgxy"
class EnvironmentService {
  workDir
  accessToken
  spaceKey
  previewYmlPath
  apiPath
  previewHost
  imageDirPath

  previewYmlPathExist
  previewConfig

  get protocol() {
    return new URL(this.apiPath).protocol
  }

  constructor() {
    const env = process.env
    this.workDir = env["IDE_WORK_DIR"] ?? path.join(__dirname, "../")
    this.previewYmlPath = path.join(this.workDir, ".vscode/preview.yml")
    // 图片目录直接使用工作目录（云家代码片段的场景，直接在当前目录保存图片即可）
    this.imageDirPath = this.workDir
    this.accessToken = env["X_IDE_ACCESS_TOKEN"] ?? ""
    this.spaceKey = env["X_IDE_SPACE_KEY"] ?? ""
    this.apiPath = env["X_IDE_API_ORIGIN"] ?? ""
    this.previewHost = env["IDE_APP_ACCESS_URL_DOMAIN"] ?? ""
  }

  getPreviewConfig() {
    const { previewHost, protocol } = this
    return {
      protocol,
      previewToken,
      previewHost,
    }
  }

  getPreviewUrl(port) {
    if (port) {
      const { spaceKey, previewHost, protocol } = this
      return `${protocol}//${spaceKey}-${previewToken}-${port}.${previewHost}`
    }
    throw new Error("No preview port")
  }

  async checkPreviewYmlPathExist() {
    try {
      await fs.access(this.previewYmlPath)
      this.previewYmlPathExist = true
    } catch (error) {
      this.previewYmlPathExist = false
    }
  }

  async parsePreviewYml() {
    if (this.previewYmlPathExist === undefined) {
      await this.checkPreviewYmlPathExist()
    }
    if (this.previewYmlPathExist) {
      const fileContent = await fs.readFile(this.previewYmlPath, "utf8")
      const previewConfig = yaml.load(fileContent)
      if (Array.isArray(previewConfig.apps)) {
        for (const app of previewConfig.apps) {
          if (app.root) {
            app.root = path.resolve(path.dirname(this.workDir), app.root)
          } else {
            app.root = path.resolve(path.dirname(this.workDir))
          }
        }
      } else {
        throw new Error("preview.yml apps 字段校验不通过")
      }

      this.previewConfig = previewConfig
      return previewConfig
    }
  }

  isImage(file) {
    const ext = path.extname(file).toLowerCase()
    return ext === ".jpg" || ext === ".jpeg" || ext === ".png" || ext === ".gif"
  }

  async checkImagesExist() {
    try {
      await fs.access(this.imageDirPath)
    } catch (err) {
      console.info("checkImagesExist err", err)
      return false
    }
    const files = await fs.readdir(this.imageDirPath)
    return files.some((file) => this.isImage(file))
  }

  async previewImages() {
    try {
      const files = await fs.readdir(this.imageDirPath)
      const images = files.filter((file) => this.isImage(file)).sort((a, b) => a.localeCompare(b))
      return images
    } catch (err) {
      console.error("previewImages err", err)
      return []
    }
  }

  async resetImages() {
    try {
      const images = await this.previewImages()
      if (images.length <= 0) {
        return true
      }
      const promises = images.map((file) => path.join(this.imageDirPath, file)).map((filePath) => fs.unlink(filePath))
      await Promise.all(promises)
      console.info(`Deleted ${images.length} image files`)
      return true
    } catch (err) {
      console.error("resetImages err", err)
      return false
    }
  }
}

module.exports = EnvironmentService
