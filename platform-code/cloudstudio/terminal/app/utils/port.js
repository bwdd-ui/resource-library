const cp = require("child_process")
const path = require("path")
const portscanner = require("portscanner")
const readline = require("readline")

function scanPort(port, timeout = 100, maxCount = 10 * 60) {
  return new Promise((resolve, reject) => {
    let count = 0
    const timerId = setInterval(() => {
      if (count > maxCount) {
        clearInterval(timerId)
        reject(`${port} is not opened after ${maxCount} attempts`)
        return
      }
      portscanner.checkPortStatus(port).then(
        (status) => {
          if (status === "open") {
            clearInterval(timerId)
            resolve(count)
          }
        },
        (err) => {
          console.log(err)
        },
      )
      count++
    }, timeout)
  })
}

const getPorts = () => {
  const hiddenList = [
    "2376", // dockerd
    "8686", // original code bans this port
    "22440", // ws-agent
    "65210", // editor-server
    "443", // https
    "49983", // envd（沙箱环境变量服务 /envs /init）
    "52025", // keepalive（心跳保活端口）
  ]
  return new Promise((resolve) => {
    const next = []
    const rl = readline.createInterface({
      input: cp.execFile(path.join(__dirname, `../bin/ss-${process.arch === "arm64" ? "arm64" : "x64"}`), ["-Hlnpt"])
        .stdout,
    })

    rl.on("line", (line) => {
      const args = line.trim().split(/\s+/)
      if (args.length < 5) {
        return
      }
      const port = args?.[3]?.split(":")?.at(-1)
      if (Number(port) > 50000 || hiddenList.includes(port)) {
        return
      }
      // 处理 flutter 模板 问题
      if (port === "9100" && args.length === 6 && args[5].includes("dart")) {
        return
      }

      console.log(`line read`, port)
      next.push(port)
    })

    rl.on("close", () => {
      console.log(`line close`, next)
      resolve(next)
    })
  })
}

module.exports = {
  scanPort,
  getPorts,
}
