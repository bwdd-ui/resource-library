const pty = require("node-pty")
const os = require("os")
const { termCodeStatusKey, termStatusMap } = require("../constants/term")
const { termInitCacheMessageKey } = require("./term")

const termMap = {}
const isWin32 = os.platform() === "win32"
const initCharacter = "➜"
const initCharacterZSh = "⚡"
const autoRunTermMap = {}

async function initTerminal(cols, rows) {
  return new Promise((resolve) => {
    const colsNumber = parseInt(cols)
    const rowsNumber = parseInt(rows)
    const shell = process.platform === "win32" ? "powershell.exe" : "zsh"
    const term = pty.spawn(shell, ["--login"], {
      name: "xterm-256color",
      cols: colsNumber ?? 80,
      rows: rowsNumber ?? 24,
      cwd: process.env.IDE_WORK_DIR,
      env: {
        ...process.env, // 继承当前环境
        DISABLE_UPDATE_PROMPT: "true", // <-- 添加这一行来禁用更新提示
      },
      encoding: isWin32 ? null : "utf8",
    })

    term.on("error", (err) => {
      console.error(`Error: ${err.message}`)
    })

    let flag = false
    term.on("data", (data) => {
      // 初始化term时，cache message；当initCharacter出现时，开始cache
      if (data?.includes(initCharacter) || data?.includes(initCharacterZSh)) {
        flag = true
      }

      if (flag) {
        term[termInitCacheMessageKey] += data
      }
    })

    term[termCodeStatusKey] = termStatusMap.init
    termMap[term.pid] = term
    resolve(term)
  })
}

async function initAutoRunTerminal(name) {
  const term = await initTerminal()
  autoRunTermMap[name] = term
  return term
}

const getTerm = (pid) => {
  return termMap[pid]
}

const getAutoRunTerm = (name) => {
  return autoRunTermMap[name]
}

const getAllAutoRunTerm = () => {
  return autoRunTermMap
}

module.exports = {
  initTerminal,
  termMap,
  getTerm,
  initAutoRunTerminal,
  getAutoRunTerm,
  initCharacter,
  getAllAutoRunTerm,
}
