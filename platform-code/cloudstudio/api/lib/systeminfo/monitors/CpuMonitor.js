import fs from "fs/promises"
import { formatBytes } from "../../../utils/system.js"
import { ResourceMonitor } from "../base/ResourceMonitor.js"
import { ERROR_TYPES, createErrorResult } from "../constants.js"
import { CgroupStrategy } from "../strategies/CgroupStrategy.js"

// CPU Resource Monitor
export class CpuMonitor extends ResourceMonitor {
  constructor() {
    super("CPU")
  }

  async collectRawData() {
    const cgroupStrategy = await CgroupStrategy.create()
    const cpuData = await cgroupStrategy.getCpuInfo()
    const uptime = parseFloat(await fs.readFile("/proc/uptime", "utf8").then((data) => data.split(" ")[0]))

    return { ...cpuData, uptime }
  }

  async processData({ coresLimit, usage, uptime }) {
    const coreCount = coresLimit === "unknown" ? 1 : parseFloat(coresLimit)
    const usagePercent = uptime > 0 && coreCount > 0 ? ((usage / 1e9 / (uptime * coreCount)) * 100).toFixed(2) : "0.00"

    return {
      cgroupVersion: await CgroupStrategy.detectVersion(),
      coresLimit,
      totalUsage: formatBytes(usage, 0) + " (ns)",
      usagePercent: usagePercent + "%",
    }
  }

  createError(error) {
    return createErrorResult(ERROR_TYPES.CPU_INFO_FAILED, error.message)
  }
}
