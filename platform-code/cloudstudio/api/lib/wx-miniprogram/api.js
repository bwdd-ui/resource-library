/**
 * WeChat Mini Program Deployment HTTP API
 * Provides upload, preview, and member management endpoints
 */
import fs from "fs"
import { z } from "zod"
import { getWxCredentials, getProjectPath, generateVersion } from "./config.js"
import { upload, preview, manageMember } from "./ci.js"

// ============= Request Validation Schemas =============

const UploadSchema = z.object({
  appId: z.string().optional(),
  privateKey: z.string().optional(),
  projectPath: z.string().optional(),
  version: z.string().optional(),
  desc: z.string().optional(),
  apiHost: z.string().url("apiHost must be a valid URL").optional(),
  skipBuild: z.boolean().optional(),
  robot: z.number().min(1).max(30).optional(),
})

const PreviewSchema = z.object({
  appId: z.string().optional(),
  privateKey: z.string().optional(),
  projectPath: z.string().optional(),
  version: z.string().optional(),
  desc: z.string().optional(),
  apiHost: z.string().url("apiHost must be a valid URL").optional(),
  skipBuild: z.boolean().optional(),
  skipUpload: z.boolean().optional(),
  qrcodeFormat: z.enum(["image", "terminal", "base64"]).optional(),
  pagePath: z.string().optional(),
  searchQuery: z.string().optional(),
  robot: z.number().min(1).max(30).optional(),
})

const MemberSchema = z.object({
  appId: z.string().optional(),
  privateKey: z.string().optional(),
  action: z.enum(["bind", "unbind"]),
  wechatId: z.string().min(1, "wechatId is required"),
  remark: z.string().optional(),
  robot: z.number().min(1).max(30).optional(),
})

// ============= Response Helpers =============

/**
 * Normalize private key format
 * Handles escaped newlines from JSON transport.
 * PEM structure normalization (single-line re-wrapping, PKCS#1->PKCS#8) is
 * handled by ci.js convertToPKCS8 before writing to temp file.
 */
function normalizePrivateKey(privateKey) {
  if (!privateKey) {
    return privateKey
  }

  // If key contains literal \n strings (e.g. from JSON), replace with actual newlines
  if (privateKey.includes("\\n")) {
    privateKey = privateKey.replace(/\\n/g, "\n")
  }

  return privateKey
}

function sendResponse(res, code, message, data = null) {
  res.status(200).json({
    code,
    message,
    data,
  })
}

function sendSuccess(res, data, message = "success") {
  sendResponse(res, 0, message, data)
}

function sendError(res, message, code = -1) {
  sendResponse(res, code, message, null)
}

function sendValidationError(res, errors) {
  res.status(400).json({
    code: -1,
    message: "Invalid parameters",
    errors: errors,
  })
}

// ============= API Handlers =============

/**
 * Upload code endpoint
 * POST /wx-miniprogram/upload
 */
export async function uploadApi(req, res) {
  try {
    const parsed = UploadSchema.safeParse(req.body || {})
    if (!parsed.success) {
      return sendValidationError(res, parsed.error.errors)
    }

    const { appId, privateKey, projectPath, version, desc, apiHost, skipBuild, robot } = parsed.data

    // Get credentials: use provided ones or fallback to auth-proxy
    let credentials
    if (appId && privateKey) {
      credentials = { appId, privateKey: normalizePrivateKey(privateKey) }
    } else {
      try {
        credentials = await getWxCredentials()
      } catch (error) {
        return sendError(res, `Failed to get credentials: ${error.message}`)
      }
    }

    // Validate custom project path if provided
    if (projectPath && !fs.existsSync(projectPath)) {
      return sendError(res, `Invalid project path: ${projectPath} does not exist`)
    }

    const resolvedVersion = generateVersion(version)

    const result = await upload({
      appId: credentials.appId,
      privateKey: credentials.privateKey,
      projectPath: projectPath || undefined,
      version: resolvedVersion,
      desc: desc || `Genie upload - ${resolvedVersion}`,
      apiHost,
      skipBuild,
      robot: robot || 1,
    })

    if (result.success) {
      sendSuccess(res, {
        version: resolvedVersion,
        ...result.data,
      })
    } else {
      sendError(res, result.error || "Upload failed")
    }
  } catch (error) {
    console.error("[wx-miniprogram] Upload failed:", error)
    sendError(res, `Upload failed: ${error.message}`)
  }
}

/**
 * Generate preview QR code endpoint
 * POST /wx-miniprogram/preview
 */
export async function previewApi(req, res) {
  try {
    const parsed = PreviewSchema.safeParse(req.body || {})
    if (!parsed.success) {
      return sendValidationError(res, parsed.error.errors)
    }

    const { appId, privateKey, projectPath, version, desc, apiHost, skipBuild, skipUpload, qrcodeFormat, pagePath, searchQuery, robot } =
      parsed.data

    // Get credentials: use provided ones or fallback to auth-proxy
    let credentials
    if (appId && privateKey) {
      credentials = { appId, privateKey: normalizePrivateKey(privateKey) }
    } else {
      try {
        credentials = await getWxCredentials()
      } catch (error) {
        return sendError(res, `Failed to get credentials: ${error.message}`)
      }
    }

    // Validate custom project path if provided
    if (projectPath && !fs.existsSync(projectPath)) {
      return sendError(res, `Invalid project path: ${projectPath} does not exist`)
    }

    const resolvedVersion = generateVersion(version)

    const result = await preview({
      appId: credentials.appId,
      privateKey: credentials.privateKey,
      projectPath: projectPath || undefined,
      version: resolvedVersion,
      desc: desc || `Genie preview - ${resolvedVersion}`,
      apiHost,
      skipBuild,
      skipUpload,
      qrcodeFormat: qrcodeFormat || "image",
      pagePath,
      searchQuery,
      robot: robot || 1,
    })

    if (result.success) {
      sendSuccess(res, {
        version: resolvedVersion,
        qrcodeBase64: result.data.qrcodeBase64,
      })
    } else {
      sendError(res, result.error || "Preview generation failed")
    }
  } catch (error) {
    console.error("[wx-miniprogram] Preview failed:", error)
    sendError(res, `Preview failed: ${error.message}`)
  }
}

/**
 * Member management endpoint
 * POST /wx-miniprogram/member
 */
export async function memberApi(req, res) {
  try {
    const parsed = MemberSchema.safeParse(req.body)
    if (!parsed.success) {
      return sendValidationError(res, parsed.error.errors)
    }

    const { appId, privateKey, action, wechatId, remark, robot } = parsed.data

    // Get credentials: use provided ones or fallback to auth-proxy
    let credentials
    if (appId && privateKey) {
      credentials = { appId, privateKey: normalizePrivateKey(privateKey) }
    } else {
      try {
        credentials = await getWxCredentials()
      } catch (error) {
        return sendError(res, `Failed to get credentials: ${error.message}`)
      }
    }

    let projectPath
    try {
      projectPath = getProjectPath()
    } catch (error) {
      return sendError(res, `Invalid project path: ${error.message}`)
    }

    const result = await manageMember({
      appId: credentials.appId,
      privateKey: credentials.privateKey,
      projectPath,
      action,
      wechatId,
      remark,
      robot: robot || 1,
    })

    if (result.success) {
      const actionText = action === "bind" ? "Member added" : "Member removed"
      sendSuccess(res, result.data, actionText)
    } else {
      sendError(res, result.error || "Member management failed")
    }
  } catch (error) {
    console.error("[wx-miniprogram] Member management failed:", error)
    sendError(res, `Member management failed: ${error.message}`)
  }
}

/**
 * Get config info endpoint (for debugging)
 * GET /wx-miniprogram/config
 */
export async function getConfigApi(req, res) {
  try {
    let credentials
    try {
      credentials = await getWxCredentials()
    } catch (error) {
      return sendError(res, `Failed to get credentials: ${error.message}`)
    }

    let projectPath
    try {
      projectPath = getProjectPath()
    } catch (error) {
      projectPath = null
    }

    sendSuccess(res, {
      appId: credentials.appId,
      hasPrivateKey: !!credentials.privateKey,
      projectPath,
      defaultVersion: generateVersion(),
    })
  } catch (error) {
    console.error("[wx-miniprogram] Get config failed:", error)
    sendError(res, `Get config failed: ${error.message}`)
  }
}

export default {
  uploadApi,
  previewApi,
  memberApi,
  getConfigApi,
}
