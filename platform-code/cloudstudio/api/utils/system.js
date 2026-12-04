// 转换字节单位（B -> GB/MB）
export function formatBytes(bytes, decimals = 2) {
  if (bytes === 0) return "0 B"
  if (bytes === -1) return "未限制" // cgroup v2中-1表示无限制
  const k = 1024
  const dm = decimals < 0 ? 0 : decimals
  const sizes = ["B", "KB", "MB", "GB", "TB"]
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + sizes[i]
}
