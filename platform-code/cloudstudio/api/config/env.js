import { config } from "dotenv"
import { expand } from "dotenv-expand"
import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const apiDir = path.resolve(__dirname, "..")

// 加载 .env 文件并自动展开环境变量
// 优先加载 .env.local，如果不存在则加载 .env
const envLocalPath = path.join(apiDir, ".env.local")
const envPath = path.join(apiDir, ".env")

let envConfig
if (fs.existsSync(envLocalPath)) {
  envConfig = config({ path: envLocalPath })
} else {
  envConfig = config({ path: envPath })
}
expand(envConfig)

/**
 * 获取环境变量
 */
export function getEnv(key) {
  return process.env[key]
}

/**
 * CodeBuddy Plugin 配置
 */
export const codebuddyConfig = {
  // 历史记录目录
  historyDir: getEnv("CODEBUDDY_PLUGIN_HISTORY_DIR"),
}

export default {
  codebuddyConfig,
  getEnv,
}
