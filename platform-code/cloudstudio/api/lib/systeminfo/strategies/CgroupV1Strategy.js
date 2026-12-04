import fs from "fs/promises"
import { CgroupStrategy } from "./CgroupStrategy.js"

export class CgroupV1Strategy extends CgroupStrategy {
  async getCpuInfo() {
    const quota = parseInt(await fs.readFile("/sys/fs/cgroup/cpu/cpu.cfs_quota_us", "utf8"))
    const period = parseInt(await fs.readFile("/sys/fs/cgroup/cpu/cpu.cfs_period_us", "utf8"))
    const usage = parseInt(await fs.readFile("/sys/fs/cgroup/cpuacct/cpuacct.usage", "utf8"))

    return {
      quota,
      period,
      usage,
      coresLimit: quota > 0 ? Math.round(quota / period).toString() : "unknown",
    }
  }

  async getMemoryInfo() {
    const limit = parseInt(await fs.readFile("/sys/fs/cgroup/memory/memory.limit_in_bytes", "utf8"))
    const used = parseInt(await fs.readFile("/sys/fs/cgroup/memory/memory.usage_in_bytes", "utf8"))

    return { limit, used }
  }
}
