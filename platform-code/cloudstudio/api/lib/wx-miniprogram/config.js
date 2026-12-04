/**
 * WeChat Mini Program Configuration Module
 * Fetches ak/sk from genie.auth-proxy.local HTTP endpoint
 */
import fs from "fs"

// Config service endpoint
const CONFIG_ENDPOINT = "http://genie.auth-proxy.local/get_config"
// Default project path (for miniprogram code upload)
const DEFAULT_PROJECT_PATH = "/workspace/frontend"
// Fixed build directory (where package.json and build scripts reside)
const BUILD_PATH = "/workspace/frontend"

// Config keys
const CONFIG_KEYS = {
  APP_ID: "WX_MINIPROGRAM_APP_ID",
  PRIVATE_KEY: "WX_MINIPROGRAM_PRIVATE_KEY",
}

// Config cache
let configCache = null
let configCacheTime = 0
const CONFIG_CACHE_TTL = 60 * 1000 // Cache for 60 seconds

/**
 * Fetch all config from config service
 * @returns {Promise<Object>} Config object
 */
async function fetchAllConfig() {
  const now = Date.now()

  // Check cache
  if (configCache && (now - configCacheTime) < CONFIG_CACHE_TTL) {
    return configCache
  }

  try {
    const response = await fetch(CONFIG_ENDPOINT, {
      method: "GET",
      headers: {
        "Accept": "application/json",
      },
      signal: AbortSignal.timeout(10000),
    })

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    }

    const data = await response.json()

    // Update cache
    configCache = data
    configCacheTime = now

    return data
  } catch (error) {
    if (error.name === "TimeoutError") {
      throw new Error("Fetch config timeout")
    }
    throw new Error(`Fetch config failed: ${error.message}`)
  }
}

/**
 * Clear config cache
 */
export function clearConfigCache() {
  configCache = null
  configCacheTime = 0
}

/**
 * Get WeChat Mini Program credentials
 * @returns {Promise<Object>} { appId, privateKey }
 */
export async function getWxCredentials() {
  const config = await fetchAllConfig()

  const appId = config[CONFIG_KEYS.APP_ID]
  const privateKey = config[CONFIG_KEYS.PRIVATE_KEY]

  if (!appId) {
    throw new Error(`Config does not contain ${CONFIG_KEYS.APP_ID}`)
  }

  if (!privateKey) {
    throw new Error(`Config does not contain ${CONFIG_KEYS.PRIVATE_KEY}`)
  }

  return {
    appId,
    privateKey,
  }
}

/**
 * Get project path for miniprogram code upload
 * @param {string} customPath - Custom project path
 * @returns {string} Project path
 */
export function getProjectPath(customPath) {
  const projectPath = customPath || DEFAULT_PROJECT_PATH

  if (!fs.existsSync(projectPath)) {
    throw new Error(`Project path does not exist: ${projectPath}`)
  }

  return projectPath
}

/**
 * Get the fixed build directory path
 * This is always /workspace/frontend where package.json and build scripts reside.
 * @returns {string} Build directory path
 */
export function getBuildPath() {
  return BUILD_PATH
}

/**
 * Generate version number
 * @param {string} customVersion - Custom version
 * @returns {string} Version number
 */
export function generateVersion(customVersion) {
  if (customVersion) {
    return customVersion
  }

  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  const hour = String(now.getHours()).padStart(2, "0")
  const minute = String(now.getMinutes()).padStart(2, "0")

  return `1.0.${year}${month}${day}${hour}${minute}`
}

export default {
  getWxCredentials,
  getProjectPath,
  getBuildPath,
  generateVersion,
  clearConfigCache,
  CONFIG_KEYS,
}
