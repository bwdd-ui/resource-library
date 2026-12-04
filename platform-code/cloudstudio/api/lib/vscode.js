import { spawn } from "child_process"

// vs-code 编辑器服务监听的端口
export const VSCODE_PORT = 65210

// supervisor 中的 program 名称
const VSCODE_PROGRAM = "vs-code"

// 进程内标志位：记录本进程是否已尝试拉起过 vs-code，避免重复触发。
// api 进程重启会重置该标志位，但 vs-code 由 supervisor 以 autorestart=true 守护，重复 start 亦无副作用。
let vscodeStartTriggered = false

// 通过 supervisorctl 按需拉起 vs-code。
// 使用进程内标志位保证同一 api 进程生命周期内只触发一次；触发失败时回滚标志位以便后续重试。
// 该函数不阻塞调用方，拉起结果通过日志观测。
export function ensureVscodeStarted() {
  if (vscodeStartTriggered) {
    return
  }
  vscodeStartTriggered = true

  const editorServerDir = process.env.IDE_EDITOR_SERVER_DIR
  if (!editorServerDir) {
    console.error("[vscode] IDE_EDITOR_SERVER_DIR is not set, cannot start vs-code")
    vscodeStartTriggered = false
    return
  }

  const supervisord = `${editorServerDir}/bin/supervisord`
  const confPath = `${editorServerDir}/supervisord-conf/supervisord.conf`
  const args = ["-c", confPath, "ctl", "start", VSCODE_PROGRAM]

  console.log(`[vscode] on-demand starting ${VSCODE_PROGRAM} via supervisorctl`)
  const child = spawn(supervisord, args, {
    stdio: ["ignore", "pipe", "pipe"],
    detached: false,
  })

  child.stdout.on("data", (data) => {
    console.log(`[vscode:stdout] ${data.toString().trim()}`)
  })
  child.stderr.on("data", (data) => {
    console.error(`[vscode:stderr] ${data.toString().trim()}`)
  })

  child.on("error", (err) => {
    console.error(`[vscode] failed to spawn supervisorctl: ${err.message}`)
    // 拉起失败，回滚标志位以便下次探测时重试
    vscodeStartTriggered = false
  })

  child.on("exit", (code) => {
    if (code === 0) {
      console.log(`[vscode] ${VSCODE_PROGRAM} start command finished`)
    } else {
      console.error(`[vscode] ${VSCODE_PROGRAM} start command exited with code ${code}, will retry on next probe`)
      // 非 0 退出通常意味着启动失败，回滚标志位以便重试
      vscodeStartTriggered = false
    }
  })
}
