import { exec } from "child_process"
import { promisify } from "util"
import { ResourceMonitor } from "../base/ResourceMonitor.js"
import { ERROR_TYPES, createErrorResult } from "../constants.js"

const execAsync = promisify(exec)

// GPU Resource Monitor
export class GpuMonitor extends ResourceMonitor {
  constructor() {
    super("GPU")
  }

  async collectRawData() {
    const { stdout } = await execAsync(
      "nvidia-smi --query-gpu=name,memory.total,memory.used,memory.free --format=csv,noheader,nounits",
    )
    return stdout.trim().split("\n")
  }

  processData(gpuLines) {
    const gpus = gpuLines
      .filter((line) => line.trim())
      .map((line) => {
        const [name, total, used, free] = line.split(",").map((item) => item.trim())
        return {
          name,
          totalMemory: (total / 1024).toFixed(1) + "GB",
          usedMemory: (used / 1024).toFixed(1) + "GB",
          freeMemory: (free / 1024).toFixed(1) + "GB",
          usage: total ? ((used / total) * 100).toFixed(2) + "%" : "N/A",
        }
      })

    return gpus.length > 0 ? gpus : { info: "No NVIDIA GPU detected in container" }
  }

  createError(error) {
    return createErrorResult(ERROR_TYPES.GPU_INFO_FAILED, error.message)
  }
}
