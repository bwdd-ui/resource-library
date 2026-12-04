/**
 * 把 envVars 写入 envd（与 initWithConfigApi 相同的 env 逻辑，抽出以便复用）：
 * 1. 获取当前环境变量 (GET http://localhost:49983/envs)
 * 2. 合并（新覆盖旧）后初始化 (POST http://localhost:49983/init)
 * 返回合并后的 mergedEnvs（供调用方按需继续设置 cbc-d config）。
 * 写入失败抛错，由调用方决定是否阻断。
 */
export const writeEnvsToEnvd = async (envVars = {}) => {
  const defaultWorkdir = process.env.DEFAULT_WORKDIR || "/workspace"
  const E2B_SANDBOX_ID = process.env.X_IDE_SPACE_KEY || ""

  // Step 1: 获取当前环境变量
  let currentEnvs = {}
  try {
    const response = await fetch("http://localhost:49983/envs", {
      method: "GET",
      signal: AbortSignal.timeout(5000), // 5秒超时
    })
    if (response.ok) {
      currentEnvs = await response.json()
    }
  } catch (error) {
    console.warn("Failed to get current envs, will use empty object:", error.message)
  }

  // Step 2: 合并环境变量 - 新环境变量覆盖旧环境变量
  const mergedEnvs = {
    ...currentEnvs,
    ...envVars,
  }

  // Step 3: 初始化环境变量
  const response = await fetch("http://localhost:49983/init", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      envVars: mergedEnvs,
      defaultWorkdir,
      E2B_SANDBOX_ID,
    }),
    signal: AbortSignal.timeout(10000), // 10秒超时
  })
  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Failed to init envd: ${response.status} ${errorText}`)
  }

  return mergedEnvs
}

/**
 * 合并的初始化接口
 * 1. 获取当前环境变量 (GET http://localhost:49983/envs)
 * 2. 合并并初始化环境变量 (POST http://localhost:49983/init)
 * 3. 如果需要,设置cbc-d配置 (POST http://localhost:65225/config)
 */
export const initWithConfigApi = async (req, res) => {
  try {
    const { envVars = {}, setConfig = false } = req.body

    // Step 1~3: 复用 writeEnvsToEnvd（获取当前 env + 合并 + 写入 /init）
    let mergedEnvs
    try {
      mergedEnvs = await writeEnvsToEnvd(envVars)
    } catch (error) {
      console.error("Failed to init envd:", error.message)
      return res.status(500).json({
        message: `Failed to init envd: ${error.message}`,
      })
    }

    // Step 4: 如果需要,设置cbc-d配置
    if (setConfig) {
      try {
        const response = await fetch("http://localhost:65225/config", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(mergedEnvs),
          signal: AbortSignal.timeout(10000), // 10秒超时
        })

        if (!response.ok) {
          console.warn(`Failed to set config: ${response.status}`)
          // 不阻断整体流程,只记录警告
        }
      } catch (error) {
        console.warn("Failed to set config:", error.message)
        // 不阻断整体流程,只记录警告
      }
    }

    // 返回成功响应
    res.status(204).send()
  } catch (error) {
    console.error("initWithConfigApi error:", error)
    res.status(500).json({
      message: "Internal Server Error",
    })
  }
}


