import { formatBytes } from "../../../utils/system.js"
import { ResourceMonitor } from "../base/ResourceMonitor.js"
import { ERROR_TYPES, createErrorResult } from "../constants.js"
import { CgroupStrategy } from "../strategies/CgroupStrategy.js"

// Memory Resource Monitor
export class MemoryMonitor extends ResourceMonitor {
  constructor() {
    super("Memory")
  }

  async collectRawData() {
    const cgroupStrategy = await CgroupStrategy.create()
    return await cgroupStrategy.getMemoryInfo()
  }

  async processData({ limit, used }) {
    const free = limit === -1 ? "N/A" : formatBytes(limit - used)
    const usagePercent = limit !== -1 && limit > 0 ? ((used / limit) * 100).toFixed(2) + "%" : "N/A (unlimited)"

    return {
      cgroupVersion: await CgroupStrategy.detectVersion(),
      total: formatBytes(limit),
      used: formatBytes(used),
      free,
      usagePercent,
    }
  }

  createError(error) {
    return createErrorResult(ERROR_TYPES.MEMORY_INFO_FAILED, error.message)
  }
}
