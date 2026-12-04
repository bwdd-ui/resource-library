# CodeBuddy Code HTTP API <sup>Beta</sup>

> **Beta**: 此 API 处于 Beta 阶段，接口可能会有调整。欢迎反馈意见。

CodeBuddy Code 提供两套公开接口，面向开发者构建 Agent 应用：

- **REST API** (`/api/v1/*`) — 无状态 HTTP 请求/响应，适合 Webhook 接入、管理操作、简单查询
- **ACP** (`/api/v1/acp`) — 有状态流式协议（JSON-RPC over SSE），适合构建完整 Agent 客户端应用

## 快速开始

### 启动 HTTP 服务

```bash
codebuddy --serve --port 8080 --session-id my-session
```

若反向代理把实例挂在子路径下，启动时加 `--base-path`（或 `CODEBUDDY_GATEWAY_BASE_PATH`）。对外 URL 变成 `http://127.0.0.1:8080/<prefix>/api/v1/...`，进程内路由仍是 `/api/v1/...`。详见 [CLI 参考](./cli-reference.md) 与 [环境变量](./env-vars.md)。

### API 文档（Swagger UI）

服务启动后访问：

- **交互式文档**: `http://127.0.0.1:8080/api/docs`
- **OpenAPI 规范**: `http://127.0.0.1:8080/api/openapi.json`

Swagger UI 提供所有公开端点的交互式测试界面。

### 验证服务正常

```bash
curl http://127.0.0.1:8080/api/v1/health
# {"data":{"status":"ok","uptime":12.3,"platforms":["generic","wecom","wechat-kf"]}}
```

## API 分层

| 层级 | 路由前缀 | 兼容性承诺 | 说明 |
|------|---------|-----------|------|
| **公开 REST API** | `/api/v1/*` | 语义化版本，不做破坏性变更 | 本文档覆盖的内容 |
| **公开 ACP 协议** | `/api/v1/acp` | 遵循 ACP 规范 | 完整对话能力，参见 [ACP 文档](https://agentclientprotocol.com) |
| **内部 RPC** | `/internal/*` | 不保证兼容性 | CLI 内部使用，不对外开放；认证开启时**同样要求凭据**（见[认证](#认证)），仅 Hook 服务代理与 MCP OAuth 回调两条路径豁免 |

## 安全

### 自定义请求头

所有 API 请求（除[豁免路径](#豁免路径)外）必须携带自定义请求头：

```
X-CodeBuddy-Request: 1
```

**原理**：自定义请求头会使浏览器的跨域请求变为"非简单请求"，强制触发 CORS preflight。配合 CORS 白名单，非法源的请求会被拦截。即使攻击者使用 `fetch(url, { mode: 'no-cors' })`，浏览器也不允许在 no-cors 模式下发送自定义头，请求会因缺少该头而被服务端拒绝（403）。

#### 豁免路径

以下路径不需要携带 `X-CodeBuddy-Request` 头：

| 路径 | 说明 |
|------|------|
| `GET /` | SPA 入口页 |
| `GET /assets/*` | 静态资源 |
| `GET /docs/*` | API 文档页 |
| `GET /manifest.webmanifest` | PWA 清单 |
| `GET /api/v1/auth/status` | 认证状态检查 |
| `POST /api/v1/auth/login` | 登录 |
| `*/api/v1/webhooks/*` | Webhook（有平台签名验证） |
| `GET /api/openapi.json` | OpenAPI 规范 |
| `GET /api/docs*` | Swagger UI |

可通过环境变量 `CODEBUDDY_DISABLE_REQUEST_VALIDATION=1` 关闭此校验。

### CORS 白名单

跨域请求的 `Origin` 会与服务端 CORS 白名单匹配，不在白名单中的来源会被拒绝（预检返回无 CORS 头的 204，实际请求返回 403 `Origin not allowed`）。白名单来源：

- 本地端点自身的回环变体（`localhost` / `127.0.0.1` / `[::1]`，**仅限服务实际监听的端口**）
- Tunnel URL（如启用）
- 配置项 `gateway.corsOrigins`
- 环境变量 `CODEBUDDY_CODE_CORS_ORIGINS`（逗号分隔，支持精确 origin、`*.domain` 子域通配和 `*` 全开）

> ⚠️ **回环来源不再被无条件放行。** 早期实现允许任意 `localhost` / `127.0.0.1` 来源（不论端口），这使用户浏览器中任何占用本地端口的页面（如恶意页运行在 `http://localhost:3000`）都能跨源调用本服务的执行进程 / 文件读写接口。Cookie 的 `SameSite=Strict` 无法防护此场景 —— 端口不属于 "site" 的组成部分，`localhost:3000` 与 `localhost:8321` 属同 site 不同 origin，浏览器会照常携带会话 Cookie。
>
> **本地开发**（Vite dev server 5173 → 后端 8321 属跨源）需显式声明来源：
>
> ```bash
> CODEBUDDY_CODE_CORS_ORIGINS=http://localhost:5173 codebuddy --serve
> ```
>
> 被拒绝时，服务端日志与 403 响应体的 `hint` 字段都会提示该配置方式。

绑定 `0.0.0.0` 时（如 `--host 0.0.0.0`，常见于云虚拟机 / 局域网暴露场景），若未显式设置 `CODEBUDDY_CODE_CORS_ORIGINS`，服务端会**自动允许所有来源**（等价于配置 `*`），无需额外配置即可通过任意 IP 或域名访问 Web UI；显式设置该环境变量时以用户配置为准。此场景下认证为强制开启（见下），凭据仍是必需的。

### 认证

`--serve` **默认开启密码认证**。首次启动会生成随机密码并写入 `~/.codebuddy/settings.json`，同时在终端打印一条带密码的可点链接：

```
  Endpoint    http://127.0.0.1:8321
  Web UI      http://127.0.0.1:8321/?password=<生成的密码>

  Password    <生成的密码>
  Config      ~/.codebuddy/settings.json
```

点击该链接即可登录 Web UI（服务端会下发有效期 30 天的 `gateway_session` Cookie，后续直接访问端点即可，无需重复输入）。

认证模式优先级（高 → 低）：

| 来源 | 取值 | 说明 |
|------|------|------|
| 环境变量 `CODEBUDDY_GATEWAY_AUTH` | `password` / `none` | 优先级最高，适合 CI |
| 命令行 `--auth <mode>` | `password` / `none` | 显式指定的逃生门，可覆盖下面的非回环强制 |
| 绑定非回环地址（如 `--host 0.0.0.0`） | 强制 `password` | 不允许被配置项关掉；但显式 `--auth none` / 环境变量仍可覆盖 |
| 配置项 `gateway.auth` | `password` / `none` | |
| 默认值 | `password` | `--serve` 的兜底模式 |

> **安全说明**：这组端点包含执行进程（`/api/v1/process/*`）、读写任意文件（`/api/v1/files/*`、`/api/v1/fs/*`）和交互式终端（`/api/v1/pty/*`）等敏感能力。因此默认强制认证（secure by default，与 [E2B Secured Access](https://e2b.dev/docs/sandbox/secured-access) 的默认行为一致）。**关闭认证意味着同机任意进程都能通过该服务执行命令、读写文件**，仅建议在隔离环境（容器 / 一次性沙箱）或 CI 中使用。

关闭认证（仅在明确知晓风险时使用，启动时会打印警告）：

```bash
codebuddy --serve --auth none
# 或
CODEBUDDY_GATEWAY_AUTH=none codebuddy --serve
```

#### 携带凭据的方式

**API 请求（`/api/v1/*`）只接受请求头或 Cookie**：

```bash
# 1) Bearer Token（推荐，同时携带安全头）
curl -H "X-CodeBuddy-Request: 1" \
     -H "Authorization: Bearer YOUR_PASSWORD" \
     http://host:port/api/v1/sessions

# 2) X-Access-Token（与 Bearer 等价，对齐 E2B envd 的凭据头习惯）
curl -H "X-CodeBuddy-Request: 1" \
     -H "X-Access-Token: YOUR_PASSWORD" \
     http://host:port/api/v1/sessions

# 3) Cookie（浏览器登录后自动携带）
curl -H "X-CodeBuddy-Request: 1" \
     -H "Cookie: gateway_session=<sha256(password)>" \
     http://host:port/api/v1/sessions
```

> ⚠️ **`?password=` 仅对 `GET /` 与 `POST /api/v1/auth/login` 有效，对其他 `/api/v1/*` 端点无效**（会返回 401）。这是有意设计：URL 会被记录到浏览器历史、服务端访问日志，并在用户复制分享链接时泄露，因此密码不出现在 API 请求的网址中。`?password=` 的唯一用途是首次进门换取 `gateway_session` Cookie。
>
> 用 `?password=` 测 API 会得到 401，这**不是**认证实现有问题。

## 响应格式

所有 `/api/v1/*` 端点使用统一的信封格式：

```jsonc
// 成功
{
    "data": { ... }
}

// 错误
{
    "error": {
        "code": "AUTH_REQUIRED",      // 机器可读错误码
        "message": "Authentication required"  // 人类可读描述
    }
}
```

## 端点概览

### 系统

| 方法 | 端点 | 说明 |
|------|------|------|
| GET | `/api/v1/health` | 健康检查 |
| GET | `/api/v1/info` | 环境信息（版本、OS、CWD 等） |
| GET | `/api/v1/metrics` | 系统资源指标 + 实例进程指标 |
| GET | `/api/v1/envs` | 环境变量（对齐 E2B envd） |

### 认证

| 方法 | 端点 | 说明 |
|------|------|------|
| GET | `/api/v1/auth/status` | 获取认证状态 |
| POST | `/api/v1/auth/login` | 密码登录，返回 token |

### Runs（Agent 执行）

| 方法 | 端点 | 说明 |
|------|------|------|
| POST | `/api/v1/runs` | 发起 Agent 执行（异步，返回 runId） |
| GET | `/api/v1/runs/:runId` | 查询执行状态 |
| GET | `/api/v1/runs/:runId/stream` | SSE 流式获取执行结果 |
| POST | `/api/v1/runs/:runId/cancel` | 取消执行 |

### Webhooks（第三方平台接入）

| 方法 | 端点 | 说明 |
|------|------|------|
| GET | `/api/v1/webhooks/:platform` | 平台 URL 验证（企微等） |
| POST | `/api/v1/webhooks/:platform` | 平台消息 Webhook 入口 |

支持的平台：`generic`、`wecom`（企业微信）、`wechat-kf`（微信客服）

### 会话

| 方法 | 端点 | 说明 |
|------|------|------|
| GET | `/api/v1/sessions` | 获取会话列表（支持 cwd 查询参数） |
| DELETE | `/api/v1/sessions/:id` | 删除会话 |
| POST | `/api/v1/sessions/:id/rename` | 重命名会话 |
| GET | `/api/v1/sessions/across-projects` | ⚠️ 已废弃，使用 `GET /api/v1/sessions?cwd=*` 代替 |
| GET | `/api/v1/sessions/workspaces` | ⚠️ 已废弃 |

### PTY（终端）

| 方法 | 端点 | 说明 |
|------|------|------|
| POST | `/api/v1/pty` | 创建 PTY 会话 |
| GET | `/api/v1/pty` | 列出 PTY 会话 |
| GET | `/api/v1/pty/:id` | 查询 PTY 会话 |
| DELETE | `/api/v1/pty/:id` | 销毁 PTY 会话 |
| GET | `/api/v1/pty/:id/output` | SSE 流式获取 PTY 输出（替代 WebSocket） |
| POST | `/api/v1/pty/:id/input/send` | 发送 PTY 输入（对齐 E2B Process.SendInput） |
| POST | `/api/v1/pty/:id/resize` | 调整 PTY 大小（对齐 E2B Process.Update） |
| WebSocket | `/api/v1/pty/:id/ws` | PTY 双向数据传输（兼容保留） |

### Workers & Daemon

Worker 是运行中的 CLI 进程（interactive / bg / daemon），通过 PID 文件注册表管理。

| 方法 | 端点 | 说明 |
|------|------|------|
| GET | `/api/v1/workers` | 获取所有活跃 Worker 列表 |
| POST | `/api/v1/workers` | 手动添加远程 Worker |
| GET | `/api/v1/workers/:id` | 获取 Worker 详情（按 PID 或名称） |
| GET | `/api/v1/workers/:id/logs` | 获取 Worker 日志（支持多类型） |
| DELETE | `/api/v1/workers/:id` | 终止 Worker 进程 |
| GET | `/api/v1/daemon/status` | 查询 Daemon 状态 |
| POST | `/api/v1/daemon/start` | 启动 Daemon |
| POST | `/api/v1/daemon/stop` | 停止 Daemon |
| POST | `/api/v1/daemon/restart` | 重启 Daemon |

**Workers 查询参数**:
- `?kind=bg` — 按类型过滤（interactive / bg / daemon / daemon-worker）
- `?local=true` — 仅返回本地 Worker（远程代理调用时使用）

**日志类型参数** (`GET /api/v1/workers/:id/logs`):
- `?type=telemetry` — 遥测日志（`~/.codebuddy/logs/{date}/`）
- `?type=process` — 进程 stdout/stderr（bg/daemon 日志）
- `?type=debug` — 调试日志（`~/.codebuddy/debug/`，需 `--debug`）
- `?type=transcript` — 对话历史摘要
- `?tail=200` — 只返回最后 N 行
- 不传 type 时自动选择最佳来源（telemetry > process > debug > transcript）

### Jobs（智能体实例）

Job 是由 `/bg`、左箭头转后台或 `codebuddy agents` 派发出的智能体实例。实例拥有独立进程生命周期，并关联一个可继续加载的对话；它不是普通会话列表项。API 可创建、监控、回复、停止、重启与删除实例。

| 方法 | 端点 | 说明 |
|------|------|------|
| GET | `/api/v1/jobs` | 获取智能体实例列表 |
| POST | `/api/v1/jobs` | 派发新的智能体实例 |
| GET | `/api/v1/jobs/events` | SSE 订阅实例增量变化 |
| GET | `/api/v1/jobs/prefs` | 获取置顶/分组偏好 |
| PUT | `/api/v1/jobs/prefs` | 更新置顶/分组偏好 |
| GET | `/api/v1/jobs/dispatch-context` | 获取可派发的仓库目录与 Agent 候选（内置四种模式 + 自定义，与主对话选择器同源）；响应含 `defaultAgentName`、`agents`、`permissionMode`（进程 `--permission-mode`） |
| GET | `/api/v1/jobs/resumable` | 获取可恢复为实例的历史对话；支持 `cwd`、`includeAttached=1` |
| POST | `/api/v1/jobs/resume` | 从历史对话恢复为智能体实例 |
| GET | `/api/v1/jobs/:id` | 获取实例详情；id 支持稳定 ID、short ID 或 sessionId |
| PATCH | `/api/v1/jobs/:id/name` | 重命名实例 |
| POST | `/api/v1/jobs/:id/reply` | 回复正在等待输入的实例 |
| POST | `/api/v1/jobs/:id/stop` | 停止实例 |
| POST | `/api/v1/jobs/:id/respawn` | 重启实例并恢复其对话 |
| DELETE | `/api/v1/jobs/:id` | 删除实例记录 |
| GET | `/api/v1/jobs/:id/stream` | SSE 流式获取实例对话输出 |
| GET | `/api/v1/jobs/:id/transcript` | 一次性读取实例最近 1000 行 ACP replay 对话（只读，不启动 worker） |

**列表查询参数** (`GET /api/v1/jobs`):
- `?all=1` — 包含已结束的实例（默认只返回运行中或等待输入的实例）
- `?cwd=<path>` — 按工作目录过滤

`GET /api/v1/jobs/events` 固定按 `all=1` 收集，首帧会包含终结态 job；事件流随后每秒比较列表快照并发送增量。

**派发请求体** (`POST /api/v1/jobs`):

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `prompt` | string | 是 | 实例初始指令；`bash` 为 `true` 时作为 shell 命令 |
| `cwd` | string | 否 | 启动目录，默认当前工作目录 |
| `model` | string | 否 | 指定模型，缺省按常规模型解析规则 |
| `effort` | string | 否 | 思考强度，可选 `minimal`/`low`/`medium`/`high`/`xhigh`/`max` |
| `permissionMode` | string | 否 | 启动权限模式，可选 `default`/`acceptEdits`/`plan`/`auto`/`dontAsk`/`bypassPermissions`。`fullAccess` 仅允许本机 Web UI 发起的派发放行；远程、Tunnel、局域网或经代理转发的调用传该值返回 `400 BAD_REQUEST` |
| `agent` | string | 否 | 主 Agent：`cli` / `ptc` / `minimal` / `create` 或自定义 agent 名。省略时：进程 `--agent` > `lastUsed` > `default` > 产品 `cli`。总闸关闭时忽略 shipped 模式名。`minimal` 与 `permissionMode=plan` 同传返回 `400 BAD_REQUEST` |
| `name` | string | 否 | 实例显示名称 |
| `bash` | boolean | 否 | 为 `true` 时派发为一次性 shell 任务而非智能体实例 |
| `sourceSessionId` | string | 否 | 从指定对话继承受限上下文，新的实例对话仍保持独立 |
| `bgIsolation` | string | 否 | 按 job 覆盖后台写隔离：`none` / `worktree`；省略时跟随全局设置 |

`effort`、`permissionMode` 与 `bgIsolation` 均按白名单校验，传入不支持的取值返回 `400 BAD_REQUEST`。省略字段表示不覆盖，由会话按配置与进程默认解析。

`GET /api/v1/jobs/dispatch-context` 响应字段：

| 字段 | 说明 |
|------|------|
| `cwd` | 当前工作目录 |
| `defaultAgentName` | 派发框默认主 Agent：进程 `--agent` 优先，否则 `lastUsed` / `default` / 产品默认 |
| `agents` | 与主对话 chip 同一份目录（`built-in` 含 cli/ptc/minimal/create，外加自定义） |
| `permissionMode` | 进程 `--permission-mode`；有值时前端压过 lastUsed 权限 chip |
| `repoTargets` | 可派发的子仓 / worktree / 已有 job 仓根 |

**SSE 事件类型** (`GET /api/v1/jobs/events`):
- `snapshot` — 首帧，完整实例数组
- `added` / `changed` / `removed` — 后续增量变化
- `keepalive` — 心跳

**列表与详情的生命周期字段**:

| 字段 | 说明 |
|------|------|
| `state` | 持久化生命周期：`working` / `blocked` / `done` / `failed` / `stopped` |
| `status` | 存活进程的即时状态：`busy` / `waiting` / `idle` / `stopped`；进程退出后省略 |
| `tempo` | 模型活动节奏：`active` / `idle` / `blocked` |
| `alive` | broker/worker 进程当前是否存活 |
| `settled` | 是否已终结；仅 `done/failed/stopped` 且 `tempo !== active` 时为真 |
| `firstTerminalAt` | 首次进入终态的 Unix 毫秒时间戳，供历史排序使用 |
| `sessionId` | 实例内部对话 ID，可通过原生 session/load 恢复查看 |

`settled` 与 `alive` 是两个正交维度：已完成但进程仍存活的实例仍可继续交互；只有 `settled=true && alive=false` 才属于“已结束智能体”历史。`webUrl` 仅在实例为本机存活进程且监听 loopback HTTP(S) 地址时返回，否则为 `null`。

**动作请求体**:

- `PATCH /:id/name`：`{ "name": "..." }`
- `POST /:id/reply`：`{ "text": "...", "bash": false }`
- `POST /resume`：`{ "sessionId": "..." }`，可带 `?cwd=<path>`；`GET /resumable` 可带 `?cwd=<path>&includeAttached=1`
- `PUT /prefs`：操作数组，支持 `{ "op": "pin", "id": "...", "pinned": true }` 与 `{ "op": "group", "id": "...", "group": "..." }`
- `/:id` 支持稳定 job id、short id 或关联 sessionId；不存在返回 `404 JOB_NOT_FOUND`。删除被 worktree/前台持有守卫拒绝时返回 `200 { "deleted": false, "reason": "..." }`。

`GET /api/v1/jobs/:id/transcript` 一次性返回 `{ sessionId, updates }`，其中 `updates` 是最近最多 1000 行转换出的 ACP replay update；`GET /api/v1/jobs/:id/stream` 返回 `text/event-stream`，先回放 transcript 尾部（最多 1000 行），随后每秒尾随新增内容。shell job 没有 session transcript，返回空流。

### Jobs 使用示例

```bash
# 派发一个后台 agent（认证服务需要附带 Bearer token）
curl -H "Authorization: Bearer $CODEBUDDY_GATEWAY_TOKEN" \
  -H 'Content-Type: application/json' \
  -X POST http://127.0.0.1:${PORT}/api/v1/jobs \
  -d '{"prompt":"检查当前仓库的测试状态","cwd":"/repo/app"}'

# 订阅所有 job 的快照和增量事件
curl -N -H "Authorization: Bearer $CODEBUDDY_GATEWAY_TOKEN" \
  http://127.0.0.1:${PORT}/api/v1/jobs/events

# 回复等待输入的 job
curl -H "Authorization: Bearer $CODEBUDDY_GATEWAY_TOKEN" \
  -H 'Content-Type: application/json' \
  -X POST http://127.0.0.1:${PORT}/api/v1/jobs/<id>/reply \
  -d '{"text":"继续","bash":false}'
```

### Channels（远程控制）
| 方法 | 端点 | 说明 |
|------|------|------|
| GET | `/api/v1/channels` | 获取客户端列表 |
| POST | `/api/v1/channels/:type/:id/start` | 启动客户端 |
| POST | `/api/v1/channels/:type/:id/stop` | 停止客户端 |
| PATCH | `/api/v1/channels/:type/:id` | 更新企微选项（`streaming` / `cards`）。写盘失败返回 409 |
| POST | `/api/v1/channels/wechat` | 创建微信实例 |
| POST | `/api/v1/channels/wecom` | 创建企微实例 |

### 文件系统（E2B 兼容）

文件内容操作（对齐 E2B envd HTTP 端点）：

| 方法 | 端点 | 说明 |
|------|------|------|
| GET | `/api/v1/files/download?path=...` | 下载文件（对齐 E2B envd GET /files） |
| POST | `/api/v1/files/upload?path=...` | 上传文件（对齐 E2B envd POST /files） |
| POST | `/api/v1/files/compose` | 合并多文件（对齐 E2B envd POST /files/compose） |

文件操作（对齐 E2B filesystem.proto）：

| 方法 | 端点 | 说明 |
|------|------|------|
| POST | `/api/v1/fs/stat` | 获取文件/目录信息（对齐 Filesystem.Stat） |
| POST | `/api/v1/fs/list` | 列出目录内容（对齐 Filesystem.ListDir） |
| POST | `/api/v1/fs/mkdir` | 创建目录（对齐 Filesystem.MakeDir） |
| POST | `/api/v1/fs/remove` | 删除文件/目录（对齐 Filesystem.Remove） |
| POST | `/api/v1/fs/move` | 移动/重命名（对齐 Filesystem.Move） |

文件监听（对齐 E2B filesystem.proto）：

| 方法 | 端点 | 说明 |
|------|------|------|
| POST | `/api/v1/fs/watch` | 流式目录监听 SSE（对齐 Filesystem.WatchDir） |
| POST | `/api/v1/fs/watcher/create` | 创建监听器（对齐 Filesystem.CreateWatcher） |
| POST | `/api/v1/fs/watcher/events` | 获取监听事件（对齐 Filesystem.GetWatcherEvents） |
| POST | `/api/v1/fs/watcher/remove` | 删除监听器（对齐 Filesystem.RemoveWatcher） |

CBC 增强：

| 方法 | 端点 | 说明 |
|------|------|------|
| GET | `/api/v1/fs/search?query=...` | 文件模糊搜索（基于 ripgrep，E2B 无对应接口） |
| GET | `/api/v1/fs/locate?path=...&cwd=...` | 定位对话里的文件引用：先按 cwd 及上级目录（止于 git 根）精确查找，再按路径后缀匹配工作区文件（E2B 无对应接口） |
| POST | `/api/v1/fs/locate-batch` | 批量定位文件引用：请求 `{ references, cwd? }`，每个引用返回 `found` / `ambiguous` / `missing` / `unknown`；规则与 `locate` 一致，结果带 5 秒缓存，单次最多处理 100 个（E2B 无对应接口） |

### 进程管理（E2B 兼容）

对齐 E2B process.proto，将 gRPC 方法映射为 REST 端点：

| 方法 | 端点 | 说明 |
|------|------|------|
| POST | `/api/v1/process/start` | 启动进程（对齐 Process.Start，支持 SSE/JSON） |
| GET | `/api/v1/process/list` | 列出运行中进程（对齐 Process.List） |
| POST | `/api/v1/process/connect` | 连接到进程 SSE 流（对齐 Process.Connect） |
| POST | `/api/v1/process/input/send` | 发送 stdin（对齐 Process.SendInput） |
| POST | `/api/v1/process/input/stream` | 流式发送 stdin（对齐 Process.StreamInput） |
| POST | `/api/v1/process/signal/send` | 发送信号（对齐 Process.SendSignal） |
| POST | `/api/v1/process/stdin/close` | 关闭 stdin（对齐 Process.CloseStdin） |
| POST | `/api/v1/process/update` | 更新进程配置如 PTY resize（对齐 Process.Update） |

### ACP（Agent Client Protocol）

| 方法 | 端点 | 说明 |
|------|------|------|
| POST | `/api/v1/acp/connect` | 建立 ACP 连接，返回 connectionId 和 sessionToken |
| GET | `/api/v1/acp` | SSE 通知订阅（需要 acp-connection-id Header） |
| POST | `/api/v1/acp` | 发送 JSON-RPC 请求（newSession、prompt、cancelRun 等） |
| DELETE | `/api/v1/acp` | 断开连接 |

### 文件变更（Checkpoint）— Internal

| 方法 | 端点 | 说明 |
|------|------|------|
| POST | `/internal/file-changes/diff` | 获取单个文件的 diff 内容 |
| POST | `/internal/file-changes/checkpoints` | 列出可回退的 checkpoint |
| POST | `/internal/file-changes/revert` | 撤回文件变更或回退到 checkpoint |

> **注意**：这些是内部端点，无稳定性保证，仅供 Web UI 消费。认证开启时同样需要携带凭据
> （`x-codebuddy-request: 1` + `Authorization: Bearer <密码>`）；Web UI 经同源 Cookie 自动满足。
> 直接用脚本调用 `/internal/*` 时必须补上这两个头，否则返回 401。

### 插件管理

| 方法 | 端点 | 说明 |
|------|------|------|
| GET | `/api/v1/plugins` | 列出已安装插件（可选 `includeBuiltin=false` 过滤内置插件） |
| POST | `/api/v1/plugins` | 安装插件 |
| POST | `/api/v1/plugins/reconcile` | 幂等物化 Host Product/settings 声明的插件状态；单次最多等待 120 秒 |
| POST | `/api/v1/plugins/reload` | 重新扫描并激活已提交的插件状态；请求 body 为空 |
| POST | `/api/v1/plugins/validate` | 验证插件/市场清单文件 |
| POST | `/api/v1/plugins/enable` | 启用插件 |
| POST | `/api/v1/plugins/disable` | 禁用插件 |
| POST | `/api/v1/plugins/uninstall` | 卸载插件 |
| POST | `/api/v1/plugins/update` | 更新插件到最新版本 |
| GET | `/api/v1/plugins/marketplaces` | 列出已配置的插件市场（可选 `includeBuiltin=false` 过滤内置市场） |
| POST | `/api/v1/plugins/marketplaces` | 添加插件市场（可选 `autoUpdate` 添加时即开启自动更新） |
| POST | `/api/v1/plugins/marketplaces/browse` | 浏览市场中的可用插件 |
| POST | `/api/v1/plugins/marketplaces/update` | 更新市场（同步远端仓库内容） |
| POST | `/api/v1/plugins/marketplaces/auto-update` | 开启/关闭市场自动更新 |
| DELETE | `/api/v1/plugins/marketplaces/:name` | 删除插件市场 |

### 配置管理

| 方法 | 端点 | 说明 |
|------|------|------|
| GET | `/api/v1/settings` | 列出所有配置 |
| GET | `/api/v1/settings/:key` | 获取单个配置值 |
| PUT | `/api/v1/settings/:key` | 设置配置值 |
| POST | `/api/v1/settings/:key/items` | 向数组类配置追加值 |
| POST | `/api/v1/settings/:key/remove` | 从数组类配置移除值 |

### 场景变体模型

| 方法 | 端点 | 说明 |
|------|------|------|
| GET | `/api/v1/model-variants/lite` | 查询 Lite 模型目录、用户配置、当前有效模型和来源 |
| PUT | `/api/v1/model-variants/lite` | 设置用户级 Lite 模型，等价于 `/model:lite <model-id>` |
| POST | `/api/v1/model-variants/lite/reset` | 恢复 Lite 默认解析，等价于 `/model:lite default` |

### 工作目录

| 方法 | 端点 | 说明 |
|------|------|------|
| GET | `/api/v1/workspace-dirs` | 列出当前附加工作目录 |
| POST | `/api/v1/workspace-dirs` | 添加单个工作目录 |
| DELETE | `/api/v1/workspace-dirs?path=` | 移除单个工作目录 |
| PUT | `/api/v1/workspace-dirs/sync` | 全量同步工作目录列表 |

### 任务模板

| 方法 | 端点 | 说明 |
|------|------|------|
| GET | `/api/v1/tasks/templates` | 获取任务模板 |
| POST | `/api/v1/tasks/templates/refresh` | 刷新（触发 AI 推荐） |

### 使用统计

| 方法 | 端点 | 说明 |
|------|------|------|
| GET | `/api/v1/stats` | 历史使用统计（跨所有项目） |
| GET | `/api/v1/stats/session` | 当前会话实时统计 |

### 链路追踪

| 方法 | 端点 | 说明 |
|------|------|------|
| GET | `/api/v1/traces` | 获取 trace 列表（支持分页和过滤） |
| GET | `/api/v1/traces/:traceId` | 获取 trace 详情（含 spans） |
| DELETE | `/api/v1/traces` | 清空所有 traces |

**Traces 查询参数**:
- `?offset=0&limit=50` — 分页（limit 上限 200）
- `?session_id=xxx` — 按会话 ID 过滤
- `?worker_pid=12345` — 指定 Worker 实例（支持远程代理）
- `?worker_pid=all` — 扫描所有实例

### 定时任务

| 方法 | 端点 | 说明 |
|------|------|------|
| GET | `/api/v1/scheduled-tasks` | 获取定时任务列表 |
| POST | `/api/v1/scheduled-tasks` | 创建定时任务 |
| PATCH | `/api/v1/scheduled-tasks/:id` | 编辑、暂停或恢复定时任务 |
| GET | `/api/v1/scheduled-tasks/:id/executions` | 获取执行记录（含 durable、queued/running 状态及 ownerKind、ownerId、ownerPid、sessionId、runId） |
| DELETE | `/api/v1/scheduled-tasks/:id` | 删除定时任务 |

**定时任务查询参数**:
- `?sessionId=xxx` — 会话 ID（必需，不传则使用当前活跃会话）

## 使用示例

> 以下示例为突出各端点自身的参数而省略了公共请求头。实际调用 `/api/v1/*` 时需要补上：
>
> ```
> -H "X-CodeBuddy-Request: 1" -H "Authorization: Bearer $PASSWORD"
> ```
>
> 其中 `$PASSWORD` 是 `--serve` 启动时打印的密码（见[认证](#认证)）。缺少安全头会得到
> 403 `Missing required header`，缺少凭据会得到 401 `AUTH_REQUIRED`。仅
> `/api/v1/health`、`/api/v1/auth/status` 等豁免端点可直接访问。

### 健康检查

```bash
curl http://127.0.0.1:8080/api/v1/health
```

### 发起 Agent 执行

```bash
# 发送消息（body 为 Gateway Protocol 格式，id/type 必填）
curl -X POST http://127.0.0.1:8080/api/v1/runs \
  -H "Content-Type: application/json" \
  -H "X-CodeBuddy-Request: 1" \
  -d '{
    "id": "run-1",
    "type": "message",
    "source": {"platform": "generic", "sender": {"id": "dev", "name": "Developer"}, "conversation": {"id": "run-1", "type": "direct"}},
    "payload": {"text": "帮我分析代码性能"}
  }'

# 响应: {"data": {"runId": "uuid-xxx", "status": "accepted"}}

# 通过 SSE 流获取结果（同样需携带 X-CodeBuddy-Request 头）
curl -H "X-CodeBuddy-Request: 1" http://127.0.0.1:8080/api/v1/runs/uuid-xxx/stream
```

#### 请求体字段（Gateway Protocol）

`POST /api/v1/runs` 的请求体为 Gateway Protocol 入站消息格式：

| 字段 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `id` | ✅ | string | 消息唯一 ID，由调用方生成，用于去重与追踪 |
| `type` | ✅ | `"message"` \| `"action"` | 消息类型。`message` 发起对话，`action` 发送控制指令 |
| `payload.text` | — | string | prompt 文本（也兼容顶层 `text` / `prompt`） |
| `payload.attachments` | — | array | 附件列表，元素含 `type`（`image`/`voice`/`video`/`file`）、`url`、`urlType`（`local-path`/`url`）等 |
| `version` | — | string | 协议版本，默认 `"1.0"` |
| `source.platform` | — | string | 来源平台，默认 `"generic"` |
| `source.sender.id` | — | string | 发送者 ID，用于限流；缺省为 `"unknown"` |
| `source.sender.name` | — | string | 发送者名称 |
| `source.conversation.id` | — | string | 会话 ID，缺省取 `id` |
| `source.conversation.type` | — | `"direct"` \| `"group"` | 会话类型，默认 `"direct"` |
| `action` | — | `"cancel"` \| `"status"` | 仅 `type="action"` 时使用的控制动作 |
| `callback.url` | — | string | 异步回传结果的回调地址（模式 B） |
| `callback.headers` | — | object | 回调请求附加的自定义头 |
| `timeoutMs` | — | number | 单次执行超时（毫秒），优先级高于 `settings.gateway.runTimeoutMs`；也可用请求头 `X-Codebuddy-Run-Timeout`。设为 0 或负数关闭超时保护 |

> 权威定义见源码 `src/node/remote-gateway/gateway-protocol.ts` 的 `GatewayInboundMessage`。

### PTY 终端管理

```bash
# 创建终端
curl -X POST http://127.0.0.1:8080/api/v1/pty \
  -H "Content-Type: application/json" \
  -d '{"cols": 120, "rows": 40}'

# 列出终端
curl http://127.0.0.1:8080/api/v1/pty

# SSE 流式获取输出（替代 WebSocket）
curl http://127.0.0.1:8080/api/v1/pty/SESSION_ID/output

# 发送输入
curl -X POST http://127.0.0.1:8080/api/v1/pty/SESSION_ID/input/send \
  -H "Content-Type: application/json" \
  -d '{"data": "ls -la\n"}'

# 调整大小
curl -X POST http://127.0.0.1:8080/api/v1/pty/SESSION_ID/resize \
  -H "Content-Type: application/json" \
  -d '{"cols": 200, "rows": 50}'

# 销毁终端
curl -X DELETE http://127.0.0.1:8080/api/v1/pty/SESSION_ID
```

### 文件系统操作（E2B 兼容）

```bash
# 下载文件
curl "http://127.0.0.1:8080/api/v1/files/download?path=/tmp/test.txt"

# 上传文件
curl -X POST "http://127.0.0.1:8080/api/v1/files/upload?path=/tmp/upload.txt" \
  -H "Content-Type: application/octet-stream" \
  --data-binary @local-file.txt

# 获取文件信息
curl -X POST http://127.0.0.1:8080/api/v1/fs/stat \
  -H "Content-Type: application/json" \
  -d '{"path": "/tmp"}'

# 列出目录
curl -X POST http://127.0.0.1:8080/api/v1/fs/list \
  -H "Content-Type: application/json" \
  -d '{"path": "/tmp", "depth": 2}'

# 创建目录
curl -X POST http://127.0.0.1:8080/api/v1/fs/mkdir \
  -H "Content-Type: application/json" \
  -d '{"path": "/tmp/new-dir"}'

# 文件模糊搜索（CBC 增强）
curl "http://127.0.0.1:8080/api/v1/fs/search?query=component&limit=10"

# 定位文件引用（CBC 增强）：省略了 src/ 前缀的 utils/git.ts 也能找到
curl "http://127.0.0.1:8080/api/v1/fs/locate?path=utils/git.ts&cwd=/path/to/project"

# 批量定位文件引用（CBC 增强）：一条消息里的全部引用一次校验
curl -X POST http://127.0.0.1:8080/api/v1/fs/locate-batch \
  -H "Content-Type: application/json" \
  -d '{"references": ["README.md", "utils/git.ts", "nope/missing.ts"], "cwd": "/path/to/project"}'
```

### 进程管理（E2B 兼容）

```bash
# 启动进程（JSON 模式）
curl -X POST http://127.0.0.1:8080/api/v1/process/start \
  -H "Content-Type: application/json" \
  -d '{"process": {"cmd": "python3", "args": ["script.py"]}, "tag": "my-script"}'

# 启动进程（SSE 流式输出）
curl -X POST http://127.0.0.1:8080/api/v1/process/start \
  -H "Content-Type: application/json" \
  -H "Accept: text/event-stream" \
  -d '{"process": {"cmd": "python3", "args": ["script.py"]}}'

# 列出运行中进程
curl http://127.0.0.1:8080/api/v1/process/list

# 发送 stdin
curl -X POST http://127.0.0.1:8080/api/v1/process/input/send \
  -H "Content-Type: application/json" \
  -d '{"process": {"pid": 12345}, "input": {"stdin": "hello\n"}}'

# 发送信号（SIGTERM）
curl -X POST http://127.0.0.1:8080/api/v1/process/signal/send \
  -H "Content-Type: application/json" \
  -d '{"process": {"tag": "my-script"}, "signal": 15}'

# 系统指标 + 实例进程指标
curl http://127.0.0.1:8080/api/v1/metrics
# 响应: { data: { ts, cpuCount, cpuUsedPct, memTotalMib, memUsedMib, diskUsed, diskTotal, instances: [{ id, cwd, pid, rssMib, heapUsedMib, heapTotalMib, uptimeSeconds, ... }] } }
```

### 会话管理

```bash
# 获取当前工作空间的会话列表
curl http://127.0.0.1:8080/api/v1/sessions

# 获取所有工作空间的会话列表
curl http://127.0.0.1:8080/api/v1/sessions?cwd=*

# 获取指定工作目录的会话列表
curl http://127.0.0.1:8080/api/v1/sessions?cwd=/path/to/workspace

# 获取指定项目的会话列表（按压缩工作目录名过滤）
curl http://127.0.0.1:8080/api/v1/sessions?cwd=*&projectId=workspace-hash

# 重命名会话
curl -X POST http://127.0.0.1:8080/api/v1/sessions/SESSION_ID/rename \
  -H "Content-Type: application/json" \
  -d '{"name": "性能优化讨论"}'
```

**cwd 查询参数说明**:

| cwd 值 | 说明 |
|--------|------|
| 不传 | 返回当前工作空间的会话 |
| `*` | 返回所有工作空间的会话 |
| `/path/to/workspace` | 返回指定工作目录的会话 |

### 文件变更管理（Internal）

> 以下 `/internal/*` 示例省略了认证头以保持简洁。认证开启时每个请求都需补上
> `-H "x-codebuddy-request: 1" -H "Authorization: Bearer $PASSWORD"`，否则返回 401。

```bash
# 获取文件 diff（需要文件在 checkpoint 中被跟踪）
curl -X POST http://127.0.0.1:8080/internal/file-changes/diff \
  -H "Content-Type: application/json" \
  -d '{"path": "/path/to/file.ts"}'
# 响应: {"data": {"path": "/path/to/file.ts", "oldText": "...", "newText": "..."}}

# 列出可回退的 checkpoint
curl -X POST http://127.0.0.1:8080/internal/file-changes/checkpoints \
  -H "Content-Type: application/json" \
  -d '{}'
# 响应: {"data": {"checkpoints": [{"id": "xxx", "label": "...", "createdAt": 1234567890, "files": [...], "additions": 5, "deletions": 2}]}}

# 按文件撤回变更
curl -X POST http://127.0.0.1:8080/internal/file-changes/revert \
  -H "Content-Type: application/json" \
  -d '{"paths": ["/path/to/file.ts"]}'
# 响应: {"data": {"success": true, "revertedFiles": ["/path/to/file.ts"]}}

# 回退到指定 checkpoint
curl -X POST http://127.0.0.1:8080/internal/file-changes/revert \
  -H "Content-Type: application/json" \
  -d '{"checkpointId": "checkpoint-uuid", "scope": "CodeAndConversation"}'
# scope 可选值: "Code"（仅回退文件）, "Conversation"（仅回退对话）, "CodeAndConversation"（全部回退）

# 撤回全部变更（回退到最早的 checkpoint）
curl -X POST http://127.0.0.1:8080/internal/file-changes/revert \
  -H "Content-Type: application/json" \
  -d '{}'
```

### 插件管理

```bash
# 列出已安装插件（每项带 isBuiltIn 布尔字段，标识是否属于内置市场）
curl http://127.0.0.1:8080/api/v1/plugins

# 只列出用户自行安装的插件，过滤掉内置市场下的插件
curl "http://127.0.0.1:8080/api/v1/plugins?includeBuiltin=false"

# 安装插件（"name@marketplace" 格式）
curl -X POST http://127.0.0.1:8080/api/v1/plugins \
  -H "Content-Type: application/json" \
  -d '{"plugin": "my-plugin@my-marketplace"}'

# 幂等物化当前 Host Product/settings 声明的全部插件状态
curl -X POST http://127.0.0.1:8080/api/v1/plugins/reconcile

# Host 也可以提交完整 Product 快照；多个快照按请求顺序处理
curl -X POST http://127.0.0.1:8080/api/v1/plugins/reconcile \
  -H "Content-Type: application/json" \
  -d '{"reason":"product-update","productConfig":{"builtInMarketPlugins":[]}}'

# 204 表示严格物化完成；409 表示 runtime 禁用了插件管理；
# 503 表示本次严格物化部分失败，可幂等重试；504 只结束当前 HTTP 等待，
# 已开始的共享物化仍在后台继续，后续请求会加入同一个进行中的操作。

# 重新扫描并激活已提交状态；请求 body 为空
curl -X POST http://127.0.0.1:8080/api/v1/plugins/reload \
  -H "Content-Type: application/json" \
  -d '{}'

# 启用插件
curl -X POST http://127.0.0.1:8080/api/v1/plugins/enable \
  -H "Content-Type: application/json" \
  -d '{"plugin": "my-plugin@my-marketplace"}'

# 禁用插件
curl -X POST http://127.0.0.1:8080/api/v1/plugins/disable \
  -H "Content-Type: application/json" \
  -d '{"plugin": "my-plugin@my-marketplace"}'

# 卸载插件
curl -X POST http://127.0.0.1:8080/api/v1/plugins/uninstall \
  -H "Content-Type: application/json" \
  -d '{"plugin": "my-plugin@my-marketplace"}'

# 更新插件到最新版本（传 waitForApply=true 可等待重建生效后再返回）
curl -X POST http://127.0.0.1:8080/api/v1/plugins/update \
  -H "Content-Type: application/json" \
  -d '{"plugin": "my-plugin@my-marketplace"}'

# 列出插件市场（每项带 isBuiltIn 布尔字段）
curl http://127.0.0.1:8080/api/v1/plugins/marketplaces

# 只列出用户自行添加的市场，过滤掉内置市场
curl "http://127.0.0.1:8080/api/v1/plugins/marketplaces?includeBuiltin=false"

# 添加插件市场
curl -X POST http://127.0.0.1:8080/api/v1/plugins/marketplaces \
  -H "Content-Type: application/json" \
  -d '{"source": "https://example.com/marketplace", "name": "my-marketplace"}'

# 添加插件市场并默认开启自动更新（等价于添加后再调一次 marketplaces/auto-update）
curl -X POST http://127.0.0.1:8080/api/v1/plugins/marketplaces \
  -H "Content-Type: application/json" \
  -d '{"source": "https://example.com/marketplace", "name": "my-marketplace", "autoUpdate": true}'

# 浏览市场中的插件
curl -X POST http://127.0.0.1:8080/api/v1/plugins/marketplaces/browse \
  -H "Content-Type: application/json" \
  -d '{"marketplace": "my-marketplace"}'

# 更新市场（真正从远端拉取最新内容）
curl -X POST http://127.0.0.1:8080/api/v1/plugins/marketplaces/update \
  -H "Content-Type: application/json" \
  -d '{"marketplace": "my-marketplace"}'

# 开启/关闭市场自动更新（开启后后台周期性同步并升级已安装插件）
curl -X POST http://127.0.0.1:8080/api/v1/plugins/marketplaces/auto-update \
  -H "Content-Type: application/json" \
  -d '{"marketplace": "my-marketplace", "autoUpdate": true}'

# 删除插件市场
curl -X DELETE http://127.0.0.1:8080/api/v1/plugins/marketplaces/my-marketplace
```

### 配置管理

```bash
# 列出所有配置
curl http://127.0.0.1:8080/api/v1/settings

# 按作用域列出配置
curl "http://127.0.0.1:8080/api/v1/settings?scope=user"

# 获取单个配置
curl http://127.0.0.1:8080/api/v1/settings/model

# 设置配置值
curl -X PUT http://127.0.0.1:8080/api/v1/settings/theme \
  -H "Content-Type: application/json" \
  -d '{"value": "dark"}'

# 向数组类配置追加值
curl -X POST http://127.0.0.1:8080/api/v1/settings/permissions/items \
  -H "Content-Type: application/json" \
  -d '{"values": ["Allow: Read(**)"]}'

# 从数组类配置移除值
curl -X POST http://127.0.0.1:8080/api/v1/settings/permissions/remove \
  -H "Content-Type: application/json" \
  -d '{"values": ["Allow: Read(**)"]}'
```

### 场景变体模型

Lite API 读写的是 `/model:lite` 使用的同一项配置。设置只写用户级 `variantModels.lite`（值未变化时不写盘）；环境变量 `CODEBUDDY_SMALL_FAST_MODEL` 和项目级 `variantModels.lite` 仍按原优先级覆盖，此时 `source` 为 `env-variant` / `settings-project`。

三个端点都可带可选的 `?sessionId=`，按该会话主模型计算动态 Default；会话必须已在本进程激活，否则返回 `404 SESSION_NOT_FOUND`。`modelId` 只接受 `models[].id`，不接受显示名称。

```bash
# 查询 Lite
curl "http://127.0.0.1:8080/api/v1/model-variants/lite?sessionId=<session-id>"
# {"data":{"configuredModelId":null,"effectiveModelId":"<lite-id>","source":"related-models",
#          "models":[{"id":"<lite-id>","name":"<Lite Name>","disabled":false}]}}

# 设置 Lite
curl -X PUT http://127.0.0.1:8080/api/v1/model-variants/lite \
  -H "Content-Type: application/json" \
  -d '{"modelId": "<model-id>"}'

# 恢复默认 Lite 解析
curl -X POST http://127.0.0.1:8080/api/v1/model-variants/lite/reset \
  -H "Content-Type: application/json" \
  -d '{}'
```

### 工作目录

管理附加工作目录，使权限系统放行这些目录下的文件操作（与 `/add-dir` 命令效果一致）。

```bash
# 列出当前附加工作目录
curl http://127.0.0.1:8080/api/v1/workspace-dirs

# 添加工作目录
curl -X POST http://127.0.0.1:8080/api/v1/workspace-dirs \
  -H "Content-Type: application/json" \
  -d '{"path": "/Users/me/other-project"}'

# 移除工作目录
curl -X DELETE "http://127.0.0.1:8080/api/v1/workspace-dirs?path=/Users/me/other-project"

# 全量同步（页面刷新恢复后调用）
curl -X PUT http://127.0.0.1:8080/api/v1/workspace-dirs/sync \
  -H "Content-Type: application/json" \
  -d '{"dirs": ["/Users/me/project-a", "/Users/me/project-b"]}'
```

**说明**：
- 添加的目录存储在 CLI scope（进程内存），实例关闭后失效
- 前端通过 Web UI 的 workspace storage 持久化，页面刷新后自动同步到后端
- 添加后，Agent 工具（Read/Write/Glob/Grep/Bash）可免询问访问这些目录

### 使用统计

```bash
# 获取历史使用统计（活动热力图、模型/工具使用排行、连续活跃天数等）
curl http://127.0.0.1:8080/api/v1/stats

# 获取当前会话的实时成本统计
curl http://127.0.0.1:8080/api/v1/stats/session
```

### 链路追踪

```bash
# 获取 trace 列表（分页）
curl "http://127.0.0.1:8080/api/v1/traces?offset=0&limit=20"

# 按会话 ID 过滤
curl "http://127.0.0.1:8080/api/v1/traces?session_id=SESSION_ID"

# 获取 trace 详情（含所有 spans）
curl http://127.0.0.1:8080/api/v1/traces/TRACE_ID

# 从远程 Worker 获取 traces
curl "http://127.0.0.1:8080/api/v1/traces?worker_pid=12345"

# 清空所有 traces
curl -X DELETE http://127.0.0.1:8080/api/v1/traces
```

### 定时任务管理

```bash
# 获取定时任务列表
curl "http://127.0.0.1:8080/api/v1/scheduled-tasks?sessionId=SESSION_ID"

# 创建定时任务（每 5 分钟执行）
curl -X POST http://127.0.0.1:8080/api/v1/scheduled-tasks \
  -H "Content-Type: application/json" \
  -d '{"cron": "*/5 * * * *", "prompt": "检查构建状态", "sessionId": "SESSION_ID"}'

# 创建一次性任务（每周一上午 9 点）
curl -X POST http://127.0.0.1:8080/api/v1/scheduled-tasks \
  -H "Content-Type: application/json" \
  -d '{"cron": "0 9 * * 1", "prompt": "生成周报", "recurring": false, "sessionId": "SESSION_ID"}'

# 创建持久化任务（重启后仍保留）
curl -X POST http://127.0.0.1:8080/api/v1/scheduled-tasks \
  -H "Content-Type: application/json" \
  -d '{"cron": "0 0 * * *", "prompt": "每日清理", "durable": true, "sessionId": "SESSION_ID"}'

# 暂停定时任务
curl -X PATCH http://127.0.0.1:8080/api/v1/scheduled-tasks/TASK_ID \
  -H "Content-Type: application/json" \
  -d '{"enabled": false, "sessionId": "SESSION_ID"}'

# 查看执行记录
curl "http://127.0.0.1:8080/api/v1/scheduled-tasks/TASK_ID/executions?sessionId=SESSION_ID"

# 删除定时任务
curl -X DELETE "http://127.0.0.1:8080/api/v1/scheduled-tasks/TASK_ID?sessionId=SESSION_ID"
```

## 错误码

| 错误码 | HTTP 状态 | 说明 |
|--------|----------|------|
| `AUTH_REQUIRED` | 401 | 需要认证 |
| `AUTH_INVALID` | 401 | 认证无效 |
| `AUTH_RATE_LIMITED` | 429 | 登录尝试过多 |
| `NOT_FOUND` | 404 | 资源不存在 |
| `BAD_REQUEST` | 400 | 请求参数错误 |
| `RATE_LIMITED` | 429 | 请求频率过高 |
| `INTERNAL_ERROR` | 500 | 服务器内部错误 |
| `SESSION_NOT_FOUND` | 404 | 会话不存在 |
| `JOB_NOT_FOUND` | 404 | Jobs 实例不存在 |
| `SESSION_DELETE_CURRENT` | 400 | 不能删除当前会话 |
| `TERMINAL_NOT_FOUND` | 404 | PTY 不存在 |
| `PROCESS_NOT_FOUND` | 404 | 进程不存在 |
| `PATH_REQUIRED` | 400 | 缺少 path 参数 |
| `PATH_NOT_DIRECTORY` | 400 | 路径不是目录 |
| `INSUFFICIENT_STORAGE` | 507 | 磁盘空间不足 |
| `RUN_NOT_FOUND` | 404 | 执行不存在 |
| `PLATFORM_UNSUPPORTED` | 400 | 不支持的 Webhook 平台 |
| `SIGNATURE_INVALID` | 403 | 签名验证失败 |
