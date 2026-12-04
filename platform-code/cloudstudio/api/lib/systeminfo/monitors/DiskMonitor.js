import { exec } from "child_process"
import yml from "js-yaml"
import { promisify } from "util"
import { spaceYmlPath } from "../../../config/config.js"
import { getFileContent } from "../../../utils/file.js"
import { ResourceMonitor } from "../base/ResourceMonitor.js"
import { ERROR_TYPES, createErrorResult } from "../constants.js"

// Load space configuration
const spaceYmlContent = getFileContent(spaceYmlPath)
let spaceContentJson = null
if (spaceYmlContent) {
  spaceContentJson = yml.load(spaceYmlContent)
}

const execAsync = promisify(exec)

// Disk Resource Monitor
export class DiskMonitor extends ResourceMonitor {
  constructor() {
    super("Disk")
  }

  async collectRawData() {
    // Get all mounted filesystems and find the main data disk
    const { stdout } = await execAsync("df -h")
    const lines = stdout.trim().split("\n")
    if (lines.length < 2) throw new Error("Failed to parse disk information")

    const [filesystem, size, used, available, usePercent, mount] = lines[1].split(/\s+/)
    const mainDisk = { size, used, available, usePercent, mount, filesystem }

    // Convert all sizes to GB for consistent calculation
    const usedInGB = this.convertToGB(mainDisk.used)
    let sizeInGB = this.convertToGB(mainDisk.size)
    let percent = mainDisk.usePercent
    let total = mainDisk.size
    if (spaceContentJson) {
      sizeInGB = this.convertToGB(spaceContentJson.totalDisk)
      percent = ((usedInGB / sizeInGB) * 100).toFixed(2) + "%"
      total = spaceContentJson.totalDisk
    }

    return {
      size: total,
      used: mainDisk.used,
      available: mainDisk.available,
      usePercent: percent,
      mount: mainDisk.mount,
    }
  }

  processData({ size, used, available, usePercent, mount }) {
    return {
      total: size,
      used: used,
      free: available,
      usagePercent: usePercent,
      mount: mount,
    }
  }

  createError(error) {
    return createErrorResult(ERROR_TYPES.DISK_INFO_FAILED, error.message)
  }

  // Helper method to convert size strings like "256G", "15G", "1024M" to GB
  convertToGB(sizeStr) {
    if (!sizeStr) return 0

    const match = sizeStr.match(/^(\d+(?:\.\d+)?)([KMGTPE]?)$/i)
    if (!match) return 0

    const value = parseFloat(match[1])
    const unit = match[2].toUpperCase()

    // Convert to GB
    const multipliers = {
      "": 1 / (1024 * 1024 * 1024), // bytes to GB
      K: 1024 / (1024 * 1024 * 1024), // KB to GB
      M: (1024 * 1024) / (1024 * 1024 * 1024), // MB to GB
      G: 1, // GB to GB
      T: 1024, // TB to GB
      P: 1024 * 1024, // PB to GB
      E: 1024 * 1024 * 1024, // EB to GB
    }

    return value * (multipliers[unit] || 0)
  }
}
