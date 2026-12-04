import { SystemResourceManager } from "./systeminfo/index.js"

// Main API endpoint - keeping the exact same interface
export async function getSystemInfo(req, res) {
  try {
    const resourceManager = new SystemResourceManager()
    const rawData = await resourceManager.getAllResourceInfo()
    const transformedData = resourceManager.transformToApiFormat(rawData)

    return res.status(200).json({
      code: 0,
      message: "",
      data: transformedData,
    })
  } catch (error) {
    console.error("System info API error:", error)
    return res.status(200).json({
      code: 10000,
      message: "Internal server error",
      data: [],
    })
  }
}
