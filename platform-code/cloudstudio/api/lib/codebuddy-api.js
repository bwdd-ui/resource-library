import fs from "fs/promises"
import path from "path"
import { codebuddyConfig } from "../config/env.js"

// 从环境变量获取历史文件夹路径
const historyFolderPath = codebuddyConfig.historyDir

/**
 * 从内容中提取 <user_query> 标签内的文本
 * 如果是 user 角色的消息，提取 <user_query> 标签内的内容
 * 否则保持原样
 */
function extractUserQuery(content, role) {
  if (role !== "user") {
    return content
  }

  // 尝试从 <user_query> 标签中提取内容
  const userQueryMatch = content.match(/<user_query>([\s\S]*?)<\/user_query>/)
  if (userQueryMatch && userQueryMatch[1]) {
    return userQueryMatch[1].trim()
  }

  return content
}

/**
 * 规范化消息内容格式
 * 将所有消息内容统一为数组格式，每个项目都有 type 字段
 * user 消息: content 为字符串时转换为 [{type: "text", text: content}]
 * assistant 消息: 已是数组格式，直接返回
 */
function normalizeMessageContent(content, role) {
  // 对于 user 角色，如果是字符串，转换为标准格式
  if (role === "user") {
    if (typeof content === "string" && content) {
      return [
        {
          type: "text",
          text: content,
        },
      ]
    }
    // 如果已是数组，直接返回
    if (Array.isArray(content)) {
      return content
    }
    // 其他情况返回空数组
    return []
  }

  // 对于 assistant 等其他角色
  if (Array.isArray(content)) {
    return content
  }

  // 如果是字符串，转换为标准格式
  if (typeof content === "string" && content) {
    return [
      {
        type: "text",
        text: content,
      },
    ]
  }

  return []
}

/**
 * 获取codebuddy会话id
 * codebuddy会话id是从history文件夹下有一个唯一的文件夹，文件夹名即为会话id
 */
const getCodebuddySessionDir = async () => {
  try {
    const sessionDir = path.resolve(historyFolderPath)

    // 读取目录中的文件夹
    const entries = await fs.readdir(sessionDir, { withFileTypes: true })

    // 过滤出目录项，排除以点开头的隐藏目录
    const directories = entries.filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))

    // 如果只有一个目录，返回其名称作为会话ID
    if (directories.length === 1) {
      return directories[0].name
    }

    // 如果有多个或没有目录，返回 null
    return null
  } catch (error) {
    console.error("[codebuddy] Error getting session id:", error)
    return null
  }
}

/**
 * 获取codebuddy对话列表
 * GET /codebuddy/conversations
 */
export const getCodebuddyConversations = async (_, res) => {
  try {
    const sessionDir = await getCodebuddySessionDir()
    const indexJsonPath = path.resolve(historyFolderPath, sessionDir, "index.json")

    // 读取 index.json 文件
    const content = await fs.readFile(indexJsonPath, "utf-8")
    const jsonData = JSON.parse(content)

    // 转换 createdAt 和 lastMessageAt 为毫秒时间戳
    if (jsonData.conversations && Array.isArray(jsonData.conversations)) {
      jsonData.conversations = jsonData.conversations.map((conversation) => ({
        ...conversation,
        createdAt: new Date(conversation.createdAt).getTime(),
        lastMessageAt: new Date(conversation.lastMessageAt).getTime(),
      }))
    }

    return res.status(200).json({
      code: 0,
      message: "",
      data: jsonData,
    })
  } catch (error) {
    console.error("[codebuddy] Error reading conversations:", error)
    return res.status(200).json({
      code: 10001,
      message: `Failed to read conversations: ${error.message}`,
      data: null,
    })
  }
}

/**
 * 获取单个会话的对话记录
 * GET /codebuddy/conversations/:conversationId
 * 根据传入的会话id，获取对应会话下面的所有对话记录
 * 首先读取index.json文件，然后根据会话id获取对应会话下面的所有对话记录
 * 组织成可以形成chat组件需要的那种数据格式，即可以区分用户和助手的对话记录的
 */
export const getConversationMessages = async (req, res) => {
  try {
    const { conversationId } = req.params
    const { include } = req.query
    const sessionDir = await getCodebuddySessionDir()

    if (!conversationId) {
      return res.status(200).json({
        code: 10002,
        message: "conversationId is required",
        data: null,
      })
    }

    // 解析 include 参数，支持逗号分隔的多个值
    // 如果未指定，则包含所有类型
    const includeTypes = include ? include.split(",").map((t) => t.trim().toLowerCase()) : null

    // 获取对话记录的索引文件路径
    const conversationIndexPath = path.resolve(historyFolderPath, sessionDir, conversationId, "index.json")

    // 读取索引文件
    const indexContent = await fs.readFile(conversationIndexPath, "utf-8")

    // 解析索引文件
    const indexData = JSON.parse(indexContent)
    const messages = indexData.messages || []

    // 获取消息内容的目录
    const messagesDir = path.dirname(conversationIndexPath)

    // 读取所有消息文件并组织成聊天格式
    const chatMessages = (
      await Promise.all(
        messages.map(async (msg) => {
          try {
            const msgFilePath = path.join(messagesDir, "messages", `${msg.id}.json`)
            const msgContent = await fs.readFile(msgFilePath, "utf-8")
            const msgData = JSON.parse(msgContent)

            // 解析消息内容
            let content = ""
            let role = msgData.role || msg.role
            try {
              const parsedMessage = JSON.parse(msgData.message)
              content = parsedMessage.content || ""
            } catch {
              content = msgData.message || ""
            }

            // 如果是 user 角色，从 <user_query> 标签中提取内容
            content = extractUserQuery(content, role)

            // 规范化消息内容格式，统一为数组
            content = normalizeMessageContent(content, role)

            // 如果指定了 include，则过滤内容
            if (includeTypes !== null) {
              // 只保留在 includeTypes 中的内容类型
              content = content.filter((item) => includeTypes.includes((item.type || "").toLowerCase()))

              // 如果过滤后没有内容了，跳过这条消息
              if (content.length === 0) {
                return null
              }
            }

            return {
              id: msg.id,
              role,
              type: "text",
              content,
              isComplete: msg.isComplete,
              createdAt: new Date().getTime(), // 如果需要精确时间戳可以从文件信息获取
            }
          } catch (err) {
            console.error(`[codebuddy] Error reading message ${msg.id}:`, err)
            return {
              id: msg.id,
              role: msg.role,
              type: msg.type,
              content: "",
              isComplete: msg.isComplete,
              error: true,
            }
          }
        }),
      )
    ).filter((msg) => msg !== null)

    return res.status(200).json({
      code: 0,
      message: "",
      data: {
        conversationId,
        messages: chatMessages,
      },
    })
  } catch (error) {
    console.error("[codebuddy] Error reading conversation messages:", error)
    return res.status(200).json({
      code: 10004,
      message: `Failed to read conversation messages: ${error.message}`,
      data: null,
    })
  }
}
