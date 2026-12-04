import { CpuMonitor } from "./monitors/CpuMonitor.js"
import { DiskMonitor } from "./monitors/DiskMonitor.js"
import { GpuMonitor } from "./monitors/GpuMonitor.js"
import { MemoryMonitor } from "./monitors/MemoryMonitor.js"

// Resource Manager - Orchestrates all monitors
export class SystemResourceManager {
  constructor() {
    this.monitors = {
      cpu: new CpuMonitor(),
      memory: new MemoryMonitor(),
      disk: new DiskMonitor(),
      gpu: new GpuMonitor(),
    }
  }

  async getAllResourceInfo() {
    const promises = Object.entries(this.monitors).map(async ([key, monitor]) => {
      const result = await monitor.getInfo()
      return [key, result]
    })

    const results = await Promise.all(promises)
    return Object.fromEntries(results)
  }

  // Transform raw data to API response format
  transformToApiFormat(rawData) {
    const { cpu: cpuInfo, memory: memoryInfo, disk: diskInfo, gpu: gpuInfo } = rawData

    // Process CPU information
    const cpu = cpuInfo.error
      ? { cores: "0", usagePercent: "0%", message: cpuInfo.message }
      : {
          cores: cpuInfo.coresLimit + "",
          usagePercent: cpuInfo.usagePercent,
        }

    // Process memory information
    const memory = memoryInfo.error
      ? { total: "0G", usagePercent: "0%", message: memoryInfo.message }
      : {
          total: memoryInfo.total,
          usagePercent: memoryInfo.usagePercent,
        }

    // Process disk information
    const disk = diskInfo.error
      ? { total: "0G", used: "0G", usagePercent: "0%", message: diskInfo.message }
      : {
          total: diskInfo.total,
          used: diskInfo.used,
          usagePercent: diskInfo.usagePercent,
        }

    // Process GPU information
    let gpu = []
    if (gpuInfo.error) {
      gpu = []
    } else if (Array.isArray(gpuInfo)) {
      gpu = gpuInfo.map((g) => ({
        usagePercent: g.usage,
        totalMemory: g.totalMemory,
        usedMemory: g.usedMemory,
        memoryUsagePercent: g.usage,
      }))
    } else if (gpuInfo.info) {
      gpu = []
    }

    return { cpu, memory, disk, gpu }
  }
}
