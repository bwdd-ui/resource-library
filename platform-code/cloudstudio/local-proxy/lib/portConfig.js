const fs = require("fs")

const PORT_CONFIG_FILE = "/run/cloudstudio/.port.config.json"
const DEFAULT_CONFIG = {
  portsList: [],
}

function loadPortConfig() {
  try {
    const data = fs.readFileSync(PORT_CONFIG_FILE, "utf8")
    return JSON.parse(data)
  } catch (err) {
    return DEFAULT_CONFIG
  }
}

let portConfig = loadPortConfig()

// 监听配置文件变化
fs.watchFile(PORT_CONFIG_FILE, (curr, prev) => {
  console.log("Port config file changed, reloading...")
  portConfig = loadPortConfig()
})

module.exports = {
  loadPortConfig,
  getPortConfig: () => portConfig,
}
