/**
 * spacelet v2 认领沙箱时的两阶段回调分发中心。
 *
 * 背景：容器先在系统盘启动（terminal / api 等服务已跑），用户认领时才把用户数据盘经
 * pivot_root 叠加进容器。spacelet 按"切根前 / 切根后"分两次回调本服务：
 *
 *   1) 切根前 POST /spacelet/before-attach（与挂盘 mount 操作并行发起）：
 *      - 更新 api 自身 process.env 的 X_IDE_SPACE_KEY 为真实 spaceKey（warm 认领后进程环境
 *        不会自动更新，rebind 后仍是 warm-xxx；同步覆盖使 healthz 等直接读到真实值）
 *      - 写用户动态 env 到 envd(49983)：不依赖用户盘，容器已在跑、49983 可达，故可在切根前完成，
 *        与挂盘并行以缩短认领耗时。spacelet 侧会等待本接口返回（保证 Running 上报前 env 已写入）。
 *
 *   2) 切根后 POST /spacelet/attached（spacelet 侧异步 fire-and-forget，不阻塞沙箱启动）：
 *      - 重跑 terminal 自启动：此时 /workspace 已 pivot 到用户盘、配置文件就绪。用户应用启动是
 *        长任务，spacelet 无需其结果，故异步触发即可。
 *      - 拉起依赖用户盘的 supervisor 服务（如 geniekit）：这些 program 的 command 指向用户盘上的
 *        /opt/geniekit，切根前不存在故系统盘阶段未起，切根后 supervisorctl reload 增量拉起。
 *
 * 后续新增切根后逻辑放 attached；新增不依赖用户盘、需尽早生效的逻辑放 before-attach。
 */

import { spawn } from "child_process"
import { promises as fs } from "fs"
import path from "path"

import { writeEnvsToEnvd } from "./envd-api.js"

// 沙箱启动时间落盘路径：与 init 脚本写 space.yaml 的目录一致（/var/run/cloudstudio）。
const sandboxStartFilePath = process.env.SANDBOX_START_FILE_PATH || "/var/run/cloudstudio/sandbox-start.json"

// 通过 supervisorctl 执行一条子命令 —— fire-and-forget，不等待返回，结果通过日志观测。
// 复用 vscode.js 中的调用范式：${IDE_EDITOR_SERVER_DIR}/bin/supervisord -c <conf> ctl <args...>。
const runSupervisorctl = (args) => {
  const editorServerDir = process.env.IDE_EDITOR_SERVER_DIR
  if (!editorServerDir) {
    console.error("[spacelet/attached] IDE_EDITOR_SERVER_DIR is not set, cannot run supervisorctl")
    return
  }

  const supervisord = `${editorServerDir}/bin/supervisord`
  const confPath = `${editorServerDir}/supervisord-conf/supervisord.conf`
  const tag = `[spacelet/attached:supervisorctl ${args.join(" ")}]`
  const child = spawn(supervisord, ["-c", confPath, "ctl", ...args], {
    stdio: ["ignore", "pipe", "pipe"],
    detached: false,
  })

  child.stdout.on("data", (data) => {
    console.log(`${tag} ${data.toString().trim()}`)
  })
  child.stderr.on("data", (data) => {
    console.error(`${tag} ${data.toString().trim()}`)
  })
  child.on("error", (err) => {
    console.error(`${tag} failed to spawn: ${err.message}`)
  })
}

// 切根后拉起依赖用户盘的 supervisor 服务（如 genie 模版的 genie-monitor-server /
// start-genie-proxy-server）：这些 program 由 preset.sh 在系统盘阶段写入
// /usr/local/share/supervisor/geniekit.conf，但其 command 依赖用户盘上的 /opt/geniekit，
// 切根前路径不存在，导致系统盘阶段未纳管或启动失败进入 FATAL。切根后 /opt/geniekit 就绪，
// 一条 reload 即可拉起。
//
// 注意：本镜像的 supervisord 为 ochinchina/supervisord（Go 实现），ctl 无 Python 版的
// reread/update，热加载新 conf 用 reload。实测 reload 走增量 reconcile —— 仅对新增/变更的
// program 生效（Added/Changed Groups），不会连带重启 api/terminal/proxy 等已运行服务，故安全。
const triggerAttachedSupervisorPrograms = () => {
  runSupervisorctl(["reload"])
}

// 调 terminal 服务重跑自启动（terminal 监听 65310）—— fire-and-forget，不等待返回。
// 切根后 /workspace 已解析到用户盘，terminal 重新读取 /workspace/.cloudstudio 即可正确启动用户应用。
const triggerReloadTerminalAutoRun = () => {
  fetch("http://localhost:65310/reloadAutoRun", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(10000),
  })
    .then((resp) => {
      if (!resp.ok) {
        console.error(`[spacelet/attached] reloadAutoRun failed: status ${resp.status}`)
      }
    })
    .catch((err) => {
      console.error("[spacelet/attached] reloadAutoRun failed:", err?.message || err)
    })
}

// 把 spacelet 通过回调 body 传来的 envVars 写入 envd（49983）。
// env 逻辑与 initWithConfigApi 一致（获取当前 env + 合并 + POST /init），复用 writeEnvsToEnvd。
// envVars 为空则跳过，不产生无谓的 envd 调用。
const writeAttachedEnvs = async (envVars) => {
  if (!envVars || Object.keys(envVars).length === 0) {
    return
  }
  await writeEnvsToEnvd(envVars)
}

// 切根前回调：更新 api 自身 process.env + 写用户动态 env 到 envd。
// spacelet 侧与挂盘并行发起并等待本接口完成；写 env 失败返回 500，由 spacelet 决定是否告警（不阻断认领）。
export const beforeAttachCallbackApi = async (req, res) => {
  const { spaceKey, envVars } = req.body || {}

  // 更新 api 自身进程的 X_IDE_SPACE_KEY 为真实 spaceKey（warm 认领后进程环境不会自动更新）。
  // 优先取 envVars（computeUserDynamicEnvs 已强制填真实值），回退顶层 spaceKey。同步、瞬时。
  const realSpaceKey = envVars?.X_IDE_SPACE_KEY || spaceKey
  if (realSpaceKey) {
    process.env.X_IDE_SPACE_KEY = realSpaceKey
  }

  // 写 env 到 envd：等待完成后再返回（容器内其他进程依赖这批 env）。
  try {
    await writeAttachedEnvs(envVars)
  } catch (err) {
    console.error("[spacelet/before-attach] writeAttachedEnvs failed:", err?.message || err)
    return res.status(500).json({ status: "error", message: err?.message || String(err) })
  }

  return res.json({ status: "ok", spaceKey })
}

// 用户认领（切根后）时记录沙箱启动时间到 /var/run/cloudstudio/sandbox-start.json，覆盖写。
// fire-and-forget：失败只告警，不影响认领流程。
const writeSandboxStartTime = async (spaceKey) => {
  const now = new Date()
  const payload = {
    spaceKey: spaceKey || process.env.X_IDE_SPACE_KEY || "",
    startTime: now.toISOString(),
    startTimestamp: now.getTime(),
  }
  try {
    await fs.mkdir(path.dirname(sandboxStartFilePath), { recursive: true })
    await fs.writeFile(sandboxStartFilePath, JSON.stringify(payload))
  } catch (err) {
    console.error("[spacelet/attached] writeSandboxStartTime failed:", err?.message || err)
  }
}

// 切根后回调：触发依赖用户盘的逻辑（当前：重跑 terminal 自启动）。
// spacelet 侧异步 fire-and-forget 调用本接口，故这里立即触发、立即返回。
export const attachedCallbackApi = async (req, res) => {
  const { spaceKey } = req.body || {}

  // 记录沙箱启动时间（覆盖写），fire-and-forget
  writeSandboxStartTime(spaceKey)

  // 切根后逻辑：异步触发，不阻塞返回（均为长任务，spacelet 无需其结果）
  // 延迟 100ms 再触发，给切根后 /workspace 的挂载/解析留出生效时间
  setTimeout(() => {
    triggerReloadTerminalAutoRun()
    // 拉起切根后才就绪的 supervisor 服务（geniekit 等依赖用户盘 /opt/geniekit 的 program）
    triggerAttachedSupervisorPrograms()
  }, 100)

  return res.json({ status: "ok", spaceKey })
}
