/**
 * WeChat Mini Program CI Core Module
 * Wraps miniprogram-ci and miniprogram-mp-ci operations
 */
import fs from "fs"
import path from "path"
import os from "os"
import crypto from "crypto"
import { exec } from "child_process"
import { promisify } from "util"
import { getProjectPath, getBuildPath } from "./config.js"

const execAsync = promisify(exec)

// Environment file name
const ENV_FILE = ".env"
// Environment variable key for API URL
const ENV_API_URL_KEY = "TARO_APP_API_URL"

/**
 * Dynamically import miniprogram-ci
 */
async function loadMiniprogramCI() {
  try {
    const ci = await import("miniprogram-ci")
    return ci.default || ci
  } catch (error) {
    throw new Error(
      `miniprogram-ci not installed, please run: npm install miniprogram-ci\n${error.message}`
    )
  }
}

/**
 * Dynamically import miniprogram-mp-ci (member management)
 */
async function loadMiniprogramMpCI() {
  try {
    const ci = await import("miniprogram-mp-ci")
    return ci.default || ci
  } catch (error) {
    throw new Error(
      `miniprogram-mp-ci not installed, please run: npm install miniprogram-mp-ci\n${error.message}`
    )
  }
}

/**
 * Normalize PEM format
 * Handles single-line PEM where header/body/footer are separated by spaces
 * @param {string} pem - PEM content
 * @returns {string} Properly formatted PEM
 */
function normalizePEM(pem) {
  const trimmed = pem.trim()

  // Quick check: if it already contains newlines, it's standard multi-line PEM
  if (trimmed.includes("\n")) {
    return trimmed
  }

  // Single-line PEM: header, base64 body, and footer all on one line separated by spaces
  const match = trimmed.match(/^(-----BEGIN [A-Z ]+-----)\s+(.+?)\s+(-----END [A-Z ]+-----)$/)

  if (match) {
    const header = match[1]
    const footer = match[3]
    const cleanBody = match[2].replace(/\s+/g, "")
    const wrappedBody = cleanBody.match(/.{1,64}/g).join("\n")
    return `${header}\n${wrappedBody}\n${footer}\n`
  }

  return trimmed
}

/**
 * Convert PKCS#1 RSA private key to PKCS#8 format
 * OpenSSL 3.x (used by Node.js 18+) doesn't support PKCS#1 by default,
 * which causes "error:1E08010C:DECODER routines::unsupported"
 * @param {string} privateKey - Private key content (PEM format)
 * @returns {string} PKCS#8 formatted private key
 */
function convertToPKCS8(privateKey) {
  // First normalize PEM format (handles single-line keys, etc.)
  const normalized = normalizePEM(privateKey)

  // Already in PKCS#8 format, no conversion needed
  if (normalized.startsWith("-----BEGIN PRIVATE KEY-----")) {
    return normalized
  }

  // PKCS#1 RSA format needs conversion
  if (normalized.startsWith("-----BEGIN RSA PRIVATE KEY-----")) {
    try {
      const keyObject = crypto.createPrivateKey({
        key: normalized,
        format: "pem",
      })
      const pkcs8Pem = keyObject.export({
        type: "pkcs8",
        format: "pem",
      })
      console.log("[wx-miniprogram] Converted PKCS#1 private key to PKCS#8 format")
      return pkcs8Pem
    } catch (error) {
      console.warn(`[wx-miniprogram] Failed to convert key format: ${error.message}`)
      // Fall through to return normalized key
    }
  }

  // If we get here, the key doesn't match any known PEM format
  if (!normalized.startsWith("-----BEGIN ")) {
    throw new Error(
      "Invalid private key format: expected PEM format starting with '-----BEGIN PRIVATE KEY-----' or '-----BEGIN RSA PRIVATE KEY-----'"
    )
  }

  return normalized
}

/**
 * Write private key to temp file
 * @param {string} privateKey - Private key content
 * @param {string} appId - Mini Program AppID
 * @returns {string} Temp file path
 */
function writePrivateKeyToTemp(privateKey, appId) {
  const tempDir = os.tmpdir()
  const keyFileName = `wx_private_${appId}_${Date.now()}.key`
  const keyFilePath = path.join(tempDir, keyFileName)

  const normalizedKey = convertToPKCS8(privateKey)
  fs.writeFileSync(keyFilePath, normalizedKey, { encoding: "utf-8", mode: 0o600 })
  return keyFilePath
}

/**
 * Cleanup temp private key file
 * @param {string} keyFilePath - Temp file path
 */
function cleanupPrivateKeyFile(keyFilePath) {
  try {
    if (keyFilePath && fs.existsSync(keyFilePath)) {
      fs.unlinkSync(keyFilePath)
    }
  } catch (error) {
    console.warn(`[wx-miniprogram] Failed to cleanup temp key file: ${error.message}`)
  }
}

/**
 * Create project instance
 * @param {Object} options - Options
 * @param {string} options.appId - Mini Program AppID
 * @param {string} options.projectPath - Project path
 * @param {string} options.privateKeyPath - Private key file path
 * @param {Object} ci - Optional miniprogram-ci instance to avoid redundant loading
 * @returns {Promise<Object>} Project instance
 */
async function createProject(options, ci) {
  if (!ci) {
    ci = await loadMiniprogramCI()
  }

  return new ci.Project({
    appid: options.appId,
    type: "miniProgram",
    projectPath: options.projectPath,
    privateKeyPath: options.privateKeyPath,
    ignores: ["node_modules/**/*"],
  })
}

/**
 * Update .env file with API URL
 * @param {string} projectRoot - Project root directory (where package.json is)
 * @param {string} apiHost - API host URL
 * @returns {Object|null} Backup info for restoration
 */
function updateEnv(projectRoot, apiHost) {
  if (!apiHost) {
    return null
  }

  const envFilePath = path.join(projectRoot, ENV_FILE)
  
  let originalContent = null
  let newContent = `${ENV_API_URL_KEY}=${apiHost}\n`

  if (fs.existsSync(envFilePath)) {
    originalContent = fs.readFileSync(envFilePath, "utf-8")
    
    // Check if TARO_APP_API_URL already exists
    const lines = originalContent.split("\n")
    let found = false
    const updatedLines = lines.map((line) => {
      if (line.startsWith(`${ENV_API_URL_KEY}=`)) {
        found = true
        return `${ENV_API_URL_KEY}=${apiHost}`
      }
      return line
    })

    if (found) {
      newContent = updatedLines.join("\n")
    } else {
      // Append to existing content
      newContent = originalContent.trimEnd() + "\n" + `${ENV_API_URL_KEY}=${apiHost}\n`
    }
  }

  fs.writeFileSync(envFilePath, newContent, "utf-8")
  console.log(`[wx-miniprogram] Updated ${ENV_FILE} with ${ENV_API_URL_KEY}=${apiHost}`)
  
  return { path: envFilePath, content: originalContent }
}

/**
 * Restore .env file to original content
 * @param {Object} backup - Backup info from updateEnv
 */
function restoreEnv(backup) {
  if (!backup) {
    return
  }

  try {
    if (backup.content === null) {
      // File didn't exist before, remove it
      if (fs.existsSync(backup.path)) {
        fs.unlinkSync(backup.path)
        console.log(`[wx-miniprogram] Removed ${ENV_FILE}`)
      }
    } else {
      // Restore original content
      fs.writeFileSync(backup.path, backup.content, "utf-8")
      console.log(`[wx-miniprogram] Restored ${ENV_FILE}`)
    }
  } catch (error) {
    console.warn(`[wx-miniprogram] Failed to restore ${ENV_FILE}: ${error.message}`)
  }
}

/**
 * Run build command before upload
 * @param {string} projectRoot - Project root directory (where package.json is)
 * @returns {Promise<void>}
 */
async function runBuild(projectRoot) {
  const buildCommand = "npm run build:weapp"

  console.log(`[wx-miniprogram] Running build command: ${buildCommand}`)
  console.log(`[wx-miniprogram] Working directory: ${projectRoot}`)

  try {
    const { stdout, stderr } = await execAsync(buildCommand, {
      cwd: projectRoot,
      maxBuffer: 10 * 1024 * 1024, // 10MB buffer
      timeout: 300000, // 5 minutes timeout
    })

    if (stdout) {
      console.log(`[wx-miniprogram] Build output:\n${stdout}`)
    }
    if (stderr) {
      console.warn(`[wx-miniprogram] Build stderr:\n${stderr}`)
    }

    console.log(`[wx-miniprogram] Build completed successfully`)
  } catch (error) {
    console.error(`[wx-miniprogram] Build failed:`, error)
    throw new Error(`Build failed: ${error.message}`)
  }
}

/**
 * Upload code
 * @param {Object} options - Upload options
 * @param {string} options.appId - Mini Program AppID
 * @param {string} options.privateKey - Private key content
 * @param {string} options.projectPath - Project root path (where package.json is)
 * @param {string} options.version - Version number
 * @param {string} options.desc - Version description
 * @param {string} options.apiHost - API host URL (optional, will update .env)
 * @param {boolean} options.skipBuild - Skip build step (optional, default: false)
 * @param {number} options.robot - Robot number (1-30)
 * @param {Function} options.onProgress - Progress callback
 * @returns {Promise<Object>} Upload result
 */
export async function upload(options) {
  const ci = await loadMiniprogramCI()
  let keyFilePath = null
  let envBackup = null

  try {
    // Build always runs in the fixed build directory (/workspace/frontend)
    const buildRoot = getBuildPath()
    // projectPath is the miniprogram code directory for upload
    const projectPath = options.projectPath
    
    // Update .env in build directory if apiHost is provided
    envBackup = updateEnv(buildRoot, options.apiHost)

    // Run build unless skipBuild is true
    if (!options.skipBuild) {
      await runBuild(buildRoot)
    } else {
      console.log(`[wx-miniprogram] Skipping build step`)
    }

    keyFilePath = writePrivateKeyToTemp(options.privateKey, options.appId)

    // Use projectPath for upload; if not provided, use build output dist directory
    const distPath = projectPath || path.join(buildRoot, "dist")
    
    if (!fs.existsSync(distPath)) {
      throw new Error(`Dist directory not found: ${distPath}. Make sure the build succeeded.`)
    }

    const project = await createProject({
      appId: options.appId,
      projectPath: distPath,
      privateKeyPath: keyFilePath,
    }, ci)

    const result = await ci.upload({
      project,
      version: options.version,
      desc: options.desc || "Auto uploaded by Genie",
      setting: {
        es6: true,
        es7: true,
        minify: true,
        codeProtect: false,
        minifyJS: true,
        minifyWXML: true,
        minifyWXSS: true,
        autoPrefixWXSS: true,
      },
      robot: options.robot || 1,
      onProgressUpdate: options.onProgress || console.log,
    })

    return {
      success: true,
      data: result,
    }
  } finally {
    cleanupPrivateKeyFile(keyFilePath)
    restoreEnv(envBackup)
  }
}

/**
 * Generate preview QR code
 * @param {Object} options - Preview options
 * @param {string} options.appId - Mini Program AppID
 * @param {string} options.privateKey - Private key content
 * @param {string} options.projectPath - Project path
 * @param {string} options.version - Version number
 * @param {string} options.desc - Version description
 * @param {string} options.apiHost - API host URL (optional, will update .env)
 * @param {boolean} options.skipBuild - Skip build step (optional, default: false)
 * @param {boolean} options.skipUpload - Skip upload step (optional, default: false). When false, also uploads code so it appears in version list.
 * @param {string} options.qrcodeFormat - QR code format: image/terminal/base64
 * @param {string} options.qrcodeOutputDest - QR code output path
 * @param {string} options.pagePath - Preview page path
 * @param {string} options.searchQuery - Launch parameters
 * @param {number} options.robot - Robot number (1-30)
 * @param {Function} options.onProgress - Progress callback
 * @returns {Promise<Object>} Preview result
 */
export async function preview(options) {
  const ci = await loadMiniprogramCI()
  let keyFilePath = null
  let envBackup = null

  try {
    // Build always runs in the fixed build directory (/workspace/frontend)
    const buildRoot = getBuildPath()
    // projectPath is the miniprogram code directory for preview
    const projectPath = options.projectPath

    // Warn if apiHost is provided but build is skipped
    if (options.skipBuild && options.apiHost) {
      console.warn(`[wx-miniprogram] Warning: apiHost is ignored when skipBuild is true (apiHost is injected at build time)`)
    }

    // Update .env in build directory and run build unless skipBuild is true
    if (!options.skipBuild) {
      envBackup = updateEnv(buildRoot, options.apiHost)
      await runBuild(buildRoot)
    } else {
      console.log(`[wx-miniprogram] Skipping build step`)
    }

    keyFilePath = writePrivateKeyToTemp(options.privateKey, options.appId)

    // Use projectPath for preview; if not provided, use build output dist directory
    const resolvedPath = projectPath || path.join(buildRoot, "dist")

    if (!fs.existsSync(resolvedPath)) {
      throw new Error(`Project directory not found: ${resolvedPath}. Make sure the build succeeded.`)
    }

    const project = await createProject({
      appId: options.appId,
      projectPath: resolvedPath,
      privateKeyPath: keyFilePath,
    }, ci)

    const outputDest =
      options.qrcodeOutputDest ||
      path.join(os.tmpdir(), `wx_preview_${Date.now()}.jpg`)

    const result = await ci.preview({
      project,
      version: options.version,
      desc: options.desc || "Auto preview by Genie",
      setting: {
        es6: true,
        es7: true,
        minify: false,
        codeProtect: false,
        minifyJS: false,
        minifyWXML: false,
        minifyWXSS: false,
        autoPrefixWXSS: true,
      },
      qrcodeFormat: options.qrcodeFormat || "image",
      qrcodeOutputDest: outputDest,
      robot: options.robot || 1,
      pagePath: options.pagePath || "",
      searchQuery: options.searchQuery || "",
      onProgressUpdate: options.onProgress || console.log,
    })

    let qrcodeBase64 = null
    if (options.qrcodeFormat !== "base64" && fs.existsSync(outputDest)) {
      const imageBuffer = fs.readFileSync(outputDest)
      qrcodeBase64 = imageBuffer.toString("base64")
      fs.unlinkSync(outputDest)
    }

    // Also upload code so the version appears in the version list
    if (!options.skipUpload) {
      try {
        console.log(`[wx-miniprogram] Uploading code to version list...`)
        await ci.upload({
          project,
          version: options.version,
          desc: options.desc || "Auto preview by Genie",
          setting: {
            es6: true,
            es7: true,
            minify: true,
            codeProtect: false,
            minifyJS: true,
            minifyWXML: true,
            minifyWXSS: true,
            autoPrefixWXSS: true,
          },
          robot: options.robot || 1,
          onProgressUpdate: options.onProgress || console.log,
        })
        console.log(`[wx-miniprogram] Upload completed, version ${options.version} is now in the version list`)
      } catch (uploadError) {
        console.warn(`[wx-miniprogram] Upload during preview failed (preview QR code is still valid): ${uploadError.message}`)
      }
    }

    return {
      success: true,
      data: {
        ...result,
        qrcodeBase64,
      },
    }
  } finally {
    cleanupPrivateKeyFile(keyFilePath)
    restoreEnv(envBackup)
  }
}

/**
 * Manage project members
 * @param {Object} options - Member management options
 * @param {string} options.appId - Mini Program AppID
 * @param {string} options.privateKey - Private key content
 * @param {string} options.projectPath - Project path
 * @param {string} options.action - Action type: bind/unbind
 * @param {string} options.wechatId - WeChat ID
 * @param {string} options.remark - Remark
 * @param {number} options.robot - Robot number (1-30)
 * @returns {Promise<Object>} Operation result
 */
export async function manageMember(options) {
  const ci = await loadMiniprogramMpCI()
  let keyFilePath = null

  try {
    keyFilePath = writePrivateKeyToTemp(options.privateKey, options.appId)

    const project = new ci.Project({
      appid: options.appId,
      type: "miniProgram",
      projectPath: options.projectPath,
      privateKeyPath: keyFilePath,
      ignores: ["node_modules/**/*"],
    })

    let actions = []
    let actionText = ""

    if (options.action === "bind") {
      actions = ["add_experiencer", "add_experiencer_dev"]
      actionText = "added"
    } else if (options.action === "unbind") {
      actions = ["delete_experiencer", "delete_experiencer_dev"]
      actionText = "removed"
    } else {
      throw new Error(`Unsupported action type: ${options.action}`)
    }

    const results = []

    for (const action of actions) {
      try {
        const result = await ci.manageProjectMember({
          project,
          action,
          robot: options.robot || 1,
          member_list: [
            {
              wechatid: options.wechatId,
              remark: options.remark || `Auto ${actionText} by Genie`,
            },
          ],
        })
        results.push({ action, success: true, data: result })
      } catch (error) {
        results.push({ action, success: false, error: error.message })
      }
    }

    const hasSuccess = results.some((r) => r.success)

    return {
      success: hasSuccess,
      data: results,
    }
  } finally {
    cleanupPrivateKeyFile(keyFilePath)
  }
}

/**
 * Get project source package size
 * @param {Object} options - Options
 * @param {string} options.appId - Mini Program AppID
 * @param {string} options.privateKey - Private key content
 * @param {string} options.projectPath - Project path
 * @returns {Promise<Object>} Package size info
 */
export async function getPackageSize(options) {
  const ci = await loadMiniprogramCI()
  let keyFilePath = null

  try {
    keyFilePath = writePrivateKeyToTemp(options.privateKey, options.appId)

    const project = await createProject({
      appId: options.appId,
      projectPath: options.projectPath,
      privateKeyPath: keyFilePath,
    })

    const result = await ci.packNpmManually({
      project,
    })

    return {
      success: true,
      data: result,
    }
  } catch (error) {
    return {
      success: false,
      error: error.message,
    }
  } finally {
    cleanupPrivateKeyFile(keyFilePath)
  }
}

export default {
  upload,
  preview,
  manageMember,
  getPackageSize,
}
