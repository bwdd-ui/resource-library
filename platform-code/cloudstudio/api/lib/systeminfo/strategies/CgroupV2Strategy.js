import fs from "fs/promises"
import { CgroupStrategy } from "./CgroupStrategy.js"

export class CgroupV2Strategy extends CgroupStrategy {
  async getCpuInfo() {
    const cpuMax = await fs.readFile("/sys/fs/cgroup/cpu.max", "utf8")
    const [quotaStr, periodStr] = cpuMax.trim().split(" ")
    const quota = parseInt(quotaStr)
    const period = parseInt(periodStr) || 100000

    const usage = await fs.readFile("/sys/fs/cgroup/cpu.stat", "utf8").then((data) => {
      const match = data.match(/usage_usec (\d+)/)
      return match ? parseInt(match[1]) * 1000 : 0
    })

    return {
      quota,
      period,
      usage,
      coresLimit: quota > 0 ? Math.round(quota / period).toString() : "unknown",
    }
  }

  async getMemoryInfo() {
    const limit = await fs.readFile("/sys/fs/cgroup/memory.max", "utf8").then((data) => {
      const val = data.trim()
      return val === "max" ? -1 : parseInt(val)
    })

    const memStat = await fs.readFile("/sys/fs/cgroup/memory.stat", "utf8")
    const statMap = this.parseMemoryStat(memStat)
    const used = statMap.total_inactive_file + statMap.active_file + statMap.memory_used || statMap.anon

    return { limit, used }
  }

  parseMemoryStat(memStat) {
    const statLines = memStat.trim().split("\n")
    const statMap = {}
    statLines.forEach((line) => {
      const [key, value] = line.split(/\s+/)
      statMap[key] = parseInt(value)
    })
    return statMap
  }
}
