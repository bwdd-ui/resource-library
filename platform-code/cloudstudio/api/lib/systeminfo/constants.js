// Error type constants
export const ERROR_TYPES = {
  CPU_INFO_FAILED: "CPU_INFO_FAILED",
  MEMORY_INFO_FAILED: "MEMORY_INFO_FAILED",
  DISK_INFO_FAILED: "DISK_INFO_FAILED",
  GPU_INFO_FAILED: "GPU_INFO_FAILED",
  CGROUP_ACCESS_FAILED: "CGROUP_ACCESS_FAILED",
}

// Error message mapping
export const ERROR_MESSAGES = {
  [ERROR_TYPES.CPU_INFO_FAILED]: "Failed to retrieve CPU resource information",
  [ERROR_TYPES.MEMORY_INFO_FAILED]: "Failed to retrieve memory resource information",
  [ERROR_TYPES.DISK_INFO_FAILED]: "Failed to retrieve disk resource information",
  [ERROR_TYPES.GPU_INFO_FAILED]: "Failed to retrieve GPU resource information",
  [ERROR_TYPES.CGROUP_ACCESS_FAILED]: "Failed to access system resource control groups",
}

// Unified error handling function
export function createErrorResult(errorType, details = null) {
  return {
    error: true,
    type: errorType,
    message: ERROR_MESSAGES[errorType] || "Unknown system error",
    details: details ? String(details) : null,
    timestamp: new Date().toISOString(),
  }
}
