import { spawn } from "child_process"
import { z } from "zod"

export function consoleApi(opt = {}) {
  const {
    defaultMaxOutput = 10 * 1024 * 1024,
    defaultTimeoutMs = 10 * 1000,
    cwd = "/workspace",
    shell = "/bin/bash",
  } = opt
  const CommandArgumentsSchema = z.object({
    command: z.string().min(1, "Command cannot be empty"),
    args: z.string().array().optional(),
    cwd: z.string().default(cwd),
    shell: z.string().default(shell),
    timeoutMs: z.number().min(1).max(300000).default(defaultTimeoutMs),
    maxOutputSize: z.number().min(1).max(defaultMaxOutput).optional(),
    env: z.record(z.string(), z.any()).optional().default({}),
    needEvent: z.boolean().optional().default(false),
  })
  return async (req, res) => {
    const parsed = CommandArgumentsSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({
        message: "Invalid Arguments",
        detail: parsed.error.errors,
      })
    }
    const { command, args, timeoutMs, maxOutputSize, env, needEvent } = parsed.data
    const startTime = new Date()
    const call = () => {
      return new Promise((resolve, reject) => {
        const process = spawn(command, args, {
          shell,
          cwd,
          stdio: ["ignore", "pipe", "pipe"],
          env: {
            ...global.process.env,
            ...env,
          },
        })
        let stdout = ""
        let stderr = ""
        let totalSize = 0
        let events = []
        // Handle stdout
        process.stdout.on("data", (data) => {
          totalSize += data.length
          if (totalSize > maxOutputSize) {
            process.kill()
            reject(new Error(`Output size exceeded ${maxOutputSize} bytes`))
          }
          if (needEvent) {
            events.push({ type: "stdout", stdout: data.toString() })
          } else {
            stdout += data.toString()
          }
        })
        // Handle stderr
        process.stderr.on("data", (data) => {
          totalSize += data.length
          if (totalSize > maxOutputSize) {
            process.kill()
            reject(new Error(`Output size exceeded ${maxOutputSize} bytes`))
          }
          if (needEvent) {
            events.push({ type: "stderr", stderr: data.toString() })
          } else {
            stderr += data.toString()
          }
        })
        // Handle process completion
        process.on("close", (code) => {
          resolve({
            exitCode: code || 0,
            stdout,
            stderr,
            events,
            startTime: startTime.toISOString(),
            endTime: new Date().toISOString(),
          })
        })
        // Handle process errors
        process.on("error", (err) => {
          console.log(err)
          reject(err)
        })
        // Set timeout
        const timeoutId = setTimeout(() => {
          process.kill()
          reject(new Error(`Command execution timed out after ${timeoutMs}ms`))
        }, timeoutMs)
        // Clear timeout on process exit
        process.on("exit", () => {
          clearTimeout(timeoutId)
        })
      })
    }
    try {
      const result = await call()
      return res.status(200).json(result)
    } catch (err) {
      return res.status(400).json({
        message: err.message,
      })
    }
  }
}

export function consoleSSEApi(opt = {}) {
  const {
    defaultTimeoutMs = 10 * 1000,
    defaultMaxOutput = 100 * 1024 * 1024,
    defaultMaxChunkSize = 1024 * 1024 * 10, // 默认每个数据包最大10MB
    defaultOutputFrequency = 0, // 默认不等待
    cwd = '/workspace',
    shell = '/bin/bash',
  } = opt
  const CommandArgumentsSchema = z.object({
    command: z.string().min(1, 'Command cannot be empty'),
    args: z.string().array().optional(),
    cwd: z.string().default(cwd),
    shell: z.string().transform((val) => (val === "" ? shell : val)).default(shell),
    timeoutMs: z.number().min(1).max(300000).default(defaultTimeoutMs),
    maxOutputSize: z
      .number()
      .max(defaultMaxOutput).transform((val) => (val === 0 ? defaultMaxOutput : val))
      .default(defaultMaxOutput),
    maxChunkSize: z
      .number()
      .max(defaultMaxChunkSize).transform((val) => (val === 0 ? defaultMaxChunkSize : val)) // 最大10MB的数据包
      .default(defaultMaxChunkSize),
    outputFrequency: z
      .number()
      .min(0) // 最小0ms,不等待
      .max(5000) // 最大5秒
      .default(defaultOutputFrequency),
    env: z.record(z.string(), z.any()).optional().default({})
  })
  return (req, res) => {
    const parsed = CommandArgumentsSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({
        message: 'Invalid Arguments',
        detail: parsed.error.errors,
      })
    }

    const {
      command,
      args,
      shell,
      timeoutMs,
      maxOutputSize,
      maxChunkSize,
      outputFrequency,
      env
    } = parsed.data

    const startTime = new Date()
    const streams = {
      stdout: { buffer: '', count: 0 },
      stderr: { buffer: '', count: 0 }
    }

    let lastSentTime = 0
    let sendTimer = null
    let totalOutputSize = 0
    let outputSizeExceeded = false
    let isResponseEnded = false

    // SSE响应头设置
    res.writeHead(200, {
      "Connection": "keep-alive",
      "Cache-Control": "no-cache",
      "Content-Type": "text/event-stream",
    })

    // 通用数据发送方法
    const sendDataChunk = (type) => {
      if (outputSizeExceeded || isResponseEnded) return

      const stream = streams[type]
      if (!stream.buffer.length) return

      // 处理数据截断
      const sendSize = Math.min(stream.buffer.length, maxChunkSize)
      const dataToSend = stream.buffer.slice(0, sendSize)
      stream.buffer = stream.buffer.slice(sendSize)

      // 计算实际发送大小
      const chunkSize = Buffer.byteLength(dataToSend)
      totalOutputSize += chunkSize

      // 检查输出限制
      if (totalOutputSize > maxOutputSize) {
        handleOutputExceeded()
        return
      }

      // 构造数据包
      const chunk = JSON.stringify({
        type,
        [type]: dataToSend,
        ...(sendSize < stream.count && {
          extra: {
            type: 'truncated',
            originalSize: stream.count,
            droppedSize: stream.count - sendSize
          }
        })
      })

      res.write(`data: ${chunk}\n\n`)
      stream.count = 0
      stream.buffer = ''
    }

    // 定时发送处理
    const scheduleSend = () => {
      if (sendTimer) return

      const now = Date.now()
      const elapsed = now - lastSentTime
      const delay = Math.max(outputFrequency - elapsed, 0)

      sendTimer = setTimeout(() => {
        sendTimer = null
        lastSentTime = Date.now()
        sendDataChunk('stdout')
        sendDataChunk('stderr')
      }, delay)
    }

    // 处理输出超限
    const handleOutputExceeded = () => {
      if (outputSizeExceeded) return
      outputSizeExceeded = true

      process.kill('SIGTERM')
      sendFinalError(`Output size exceeded ${maxOutputSize} bytes`)
    }

    // 最终错误处理, error 接受的是string，否则会展示object
    const sendFinalError = (error) => {
      if (isResponseEnded) return
      const errorChunk = JSON.stringify({
        type: 'error',
        error: error,
        startTime: startTime.toISOString(),
        endTime: new Date().toISOString(),
      })

      res.write(`data: ${errorChunk}\n\n`)
      res.end()
      isResponseEnded = true
    }

    // 进程初始化
    const process = spawn(command, args, {
      shell,
      cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...global.process.env,
        ...env
      }
    })

    // 数据接收处理
    const handleStreamData = (type) => (data) => {
      if (outputSizeExceeded || isResponseEnded) return

      const strData = data.toString()
      streams[type].buffer += strData
      streams[type].count += strData.length

      // 立即发送检查
      const now = Date.now()
      if (outputFrequency === 0){
        sendDataChunk(type);
      } else {
        if (now - lastSentTime >= outputFrequency) {
          lastSentTime = now
          sendDataChunk(type)
          scheduleSend()
        } else {
          scheduleSend()
        }
      }
    }

    // 绑定数据事件
    process.stdout.on('data', handleStreamData('stdout'))
    process.stderr.on('data', handleStreamData('stderr'))

    // 进程结束处理
    const cleanup = (code) => {
      if (isResponseEnded) return

      // 发送剩余数据
      sendDataChunk('stdout')
      sendDataChunk('stderr')

      const chunk = JSON.stringify({
        type: 'exit',
        exitCode: code || 0,
        startTime: startTime.toISOString(),
        endTime: new Date().toISOString(),
      })

      res.write(`data: ${chunk}\n\n`)
      res.end()
      isResponseEnded = true
    }

    // 绑定进程事件
    process.on('close', cleanup)
    process.on('error', (err) => {
      sendFinalError(err.message)
      cleanup()
    })

    // 超时处理
    const timeoutId = setTimeout(() => {
      process.kill()
      sendFinalError(`Command execution timed out after ${timeoutMs}ms`)
    }, timeoutMs)

    process.on('exit', () => clearTimeout(timeoutId))
  }
}
