# CodeBuddy API 文档

> codebuddy 相关接口先不对外公开提供, 目前仅仅提供给校招项目使用

## 概述

CodeBuddy API 提供了访问 CodeBuddy 插件历史对话记录的接口，支持获取会话列表和会话详情。

## 基础信息

- **Base URL**: `https://${spaceKey}--api.${region}.cloudstudio.club`
- **响应格式**: JSON

### Header 参数

| 参数          | 类型   | 必填 | 说明                                                                              | 示例               |
| ------------- | ------ | ---- | --------------------------------------------------------------------------------- | ------------------ |
| Authorization | String | 否   | 身份认证令牌                                                                      | `Bearer Token`     |
| Content-Type  | String | 否   | 请求/响应内容类型。**重要**：设置为 `application/json` 后台会以 JSON 格式返回数据 | `application/json` |

## 通用响应格式

所有接口返回统一的响应格式：

```json
{
  "code": 0,
  "message": "",
  "data": {}
}
```

### 错误码说明

| 错误码 | 说明                    |
| ------ | ----------------------- |
| 0      | 成功                    |
| 10001  | 读取会话列表失败        |
| 10002  | conversationId 参数缺失 |
| 10003  | 会话不存在              |
| 10004  | 读取会话消息失败        |

---

## API 接口

### 1. 获取会话列表

获取所有 CodeBuddy 对话会话的列表。

**请求**

```
GET /codebuddy/conversations
```

**响应示例**

```json
{
  "code": 0,
  "message": "",
  "data": {
    "conversations": [
      {
        "id": "180edfb365314f028b77c4e14d6b3101",
        "type": "craft",
        "name": "帮我写一个宠物连连看的游戏",
        "createdAt": 1768636059411,
        "lastMessageAt": 1768637732514
      },
      {
        "id": "578adc3ab9e04f76bf2c158319c8784e",
        "type": "craft",
        "name": "再帮我写一个坦克大战吧",
        "createdAt": 1768637767667,
        "lastMessageAt": 1768638557159
      },
      {
        "id": "00d40c9c3d324f038cf9abc19159632b",
        "type": "ask",
        "name": "请对明朝历史做一个总结",
        "createdAt": 1768639783452,
        "lastMessageAt": 1768639842510
      }
    ],
    "current": "00d40c9c3d324f038cf9abc19159632b"
  }
}
```

**响应字段说明**

| 字段                          | 类型   | 说明                                             |
| ----------------------------- | ------ | ------------------------------------------------ |
| conversations                 | Array  | 会话列表                                         |
| conversations[].id            | String | 会话唯一标识                                     |
| conversations[].type          | String | 会话类型：`craft`（编程创作）、`ask`（问答咨询） |
| conversations[].name          | String | 会话名称/标题                                    |
| conversations[].createdAt     | Number | 创建时间（毫秒时间戳）                           |
| conversations[].lastMessageAt | Number | 最后一条消息时间（毫秒时间戳）                   |
| current                       | String | 当前活跃的会话 ID                                |

---

### 2. 获取会话消息列表

根据会话 ID 获取该会话的所有对话消息。

**请求**

```
GET /codebuddy/conversations/:conversationId?include={types}
```

**路径参数**

| 参数           | 类型   | 必填 | 说明         |
| -------------- | ------ | ---- | ------------ |
| conversationId | String | 是   | 会话唯一标识 |

**查询参数**

| 参数    | 类型   | 必填 | 说明                                                                                                                                                                                  |
| ------- | ------ | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| include | String | 否   | 需要包含的 content 数组项类型，多个类型用逗号分隔。可选值：`text`、`tool-call`、`tool-result`。如：`text` 只返回纯文本项，`text,tool-call` 返回文本和工具调用项。不指定则返回所有类型 |

**响应示例**

```json
{
  "code": 0,
  "message": "",
  "data": {
    "conversationId": "578adc3ab9e04f76bf2c158319c8784e",
    "messages": [
      {
        "id": "5501f2c7a3dd41fe95441bf65638fcac",
        "role": "user",
        "type": "text",
        "content": [
          {
            "type": "text",
            "text": "再帮我写一个坦克大战吧"
          }
        ],
        "isComplete": true,
        "createdAt": 1768656702726
      },
      {
        "id": "acd5599d26b8420883ea778480c4f88a",
        "role": "assistant",
        "type": "text",
        "content": [
          {
            "type": "text",
            "text": "我来帮你创建一个坦克大战游戏。"
          },
          {
            "type": "tool-call",
            "toolCallId": "call_f2a58dc35736443f9e773815",
            "toolName": "write_to_file",
            "args": {
              "filePath": "/workspace/tank-battle.html",
              "content": "<!DOCTYPE html>"
            }
          }
        ],
        "isComplete": true,
        "createdAt": 1768656702727
      },
      {
        "id": "a3295ba4efa54d76a823640213b95eeb",
        "role": "tool",
        "type": "text",
        "content": [
          {
            "type": "tool-result",
            "toolCallId": "call_f2a58dc35736443f9e773815",
            "toolName": "write_to_file",
            "result": {
              "status": "success",
              "success": true
            },
            "isError": false
          }
        ],
        "isComplete": true,
        "createdAt": 1768656702726
      }
    ]
  }
}
```

**响应字段说明**

| 字段                            | 类型    | 说明                                                                   |
| ------------------------------- | ------- | ---------------------------------------------------------------------- |
| conversationId                  | String  | 会话 ID                                                                |
| messages                        | Array   | 消息列表                                                               |
| messages[].id                   | String  | 消息唯一标识                                                           |
| messages[].role                 | String  | 角色：`user`（用户）、`assistant`（助手）、`tool`（工具）              |
| messages[].type                 | String  | 消息类型，固定为 `text`                                                |
| messages[].content              | Array   | 消息内容数组                                                           |
| messages[].content[].type       | String  | 内容类型：`text`、`tool-call`、`tool-result`等, 通常关注 type = 'text' |
| messages[].content[].text       | String  | 文本内容（type 为 text 时）                                            |
| messages[].content[].toolCallId | String  | 工具调用 ID（type 为 tool-call 时）                                    |
| messages[].content[].toolName   | String  | 工具名称（type 为 tool-call 时）                                       |
| messages[].content[].args       | Object  | 工具参数（type 为 tool-call 时）                                       |
| messages[].content[].result     | Object  | 工具执行结果（type 为 tool-result 时）                                 |
| messages[].content[].isError    | Boolean | 是否错误（type 为 tool-result 时）                                     |
| messages[].isComplete           | Boolean | 本轮对话是否完成                                                       |
| messages[].createdAt            | Number  | 消息创建时间（毫秒时间戳）                                             |

---

## 内容类型说明

### 1. text 类型

纯文本消息内容。

```json
{
  "type": "text",
  "text": "这是一段文本内容"
}
```

### 2. tool-call 类型

助手调用工具的记录。

```json
{
  "type": "tool-call",
  "toolCallId": "call_f2a58dc35736443f9e773815",
  "toolName": "write_to_file",
  "args": {
    "filePath": "/workspace/example.html",
    "content": "..."
  }
}
```

### 3. tool-result 类型

工具执行结果。

```json
{
  "type": "tool-result",
  "toolCallId": "call_f2a58dc35736443f9e773815",
  "toolName": "write_to_file",
  "result": {
    "status": "success",
    "success": true,
    "result": {
      "type": "write_to_file_result",
      "path": "/workspace/example.html"
    }
  },
  "isError": false
}
```

---

### 消息过滤

使用 `include` 参数可以精确控制返回的 **content 数组项** 的类型，这样精准控制返回的消息内容，避免返回不必要的数据。

- **不指定 `include`**：返回所有消息及其所有 content 项
- **指定 `include`**：只返回 content 数组中类型匹配的项，未匹配的项会被过滤掉
- 如果一条消息的 content 数组过滤后为空，整条消息会被移除

**过滤示例：**

原始消息：

```json
{
  "role": "assistant",
  "content": [
    {"type": "text", "text": "我来帮你创建游戏"},
    {"type": "tool-call", "toolName": "write_to_file", "args": {...}},
    {"type": "text", "text": "文件已创建"}
  ]
}
```

使用 `include=text` 后：

```json
{
  "role": "assistant",
  "content": [
    { "type": "text", "text": "我来帮你创建游戏" },
    { "type": "text", "text": "文件已创建" }
  ]
}
```

**常用场景：**

- `include=text` - 只保留纯文本内容项（推荐用于聊天界面）
- `include=text,tool-call` - 保留文本和工具调用项，隐藏工具执行结果
- 不传参数 - 返回完整对话记录（包含所有 content 项类型）

---

## 会话类型说明

CodeBuddy 支持两种会话类型：

| 类型    | 说明     | 典型场景                       |
| ------- | -------- | ------------------------------ |
| `craft` | 编程创作 | 代码编写、项目开发、游戏制作等 |
| `ask`   | 问答咨询 | 知识问答、技术咨询、概念解释等 |

---
