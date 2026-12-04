import fs from "fs/promises"

// Strategy pattern for cgroup versions
export class CgroupStrategy {
  static async create() {
    const version = await this.detectVersion()
    return version === 2
      ? new (await import("./CgroupV2Strategy.js")).CgroupV2Strategy()
      : new (await import("./CgroupV1Strategy.js")).CgroupV1Strategy()
  }

  static async detectVersion() {
    try {
      await fs.access("/sys/fs/cgroup/cgroup.controllers")
      return 2
    } catch {
      return 1
    }
  }
}
