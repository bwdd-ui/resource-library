# 环境变量参考

CodeBuddy Code 支持通过环境变量来控制其行为。这些变量可以在启动前设置，也可以在 [`settings.json`](./settings.md#可用设置) 的 `env` 字段中配置以应用到每个会话。

> **提示**：除特别声明外，环境变量也可以在 `settings.json` 的 `env` 字段中设置，这样可以自动为每个会话应用，或为整个团队推出配置。
>
> **例外**：`CODEBUDDY_IS_SANDBOX` 只认进程环境变量，**不会**从 `settings.json` 的 `env`（含项目级）注入，避免仓库静默提权。详见[沙箱 full pass（高危）](#沙箱-full-pass-高危)。

## 认证相关

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_API_KEY` | API 密钥。设置此密钥用于模型接口调用。在非交互模式 (`-p`) 下始终使用此密钥 |
| `CODEBUDDY_AUTH_TOKEN` | CodeBuddy 平台认证令牌，用于所有平台接口调用 |
| `CODEBUDDY_CUSTOM_HEADERS` | 自定义 HTTP 请求头。格式：`Name: Value`，多个请求头用换行符或 `\n` 分隔 |
| `CODEBUDDY_PASSTHROUGH_HEADER_PREFIXES` | 允许调用方（stream-json / print 链路，及 ACP 链路——workbuddy 端侧 spawn cbc 子进程后经 ACP `session/prompt` 驱动，均经 `_meta['codebuddy.ai'].customPassthroughHeaders`）逐轮透传到官方 model gateway 的自定义 header 前缀白名单。逗号分隔、大小写不敏感（如 `x-wb-,x-mobile-`）。**默认空 = 功能关闭**（安全 kill-switch）；即安全边界，须选与内部 `X-*` header 命名空间不相交的前缀。仅对官方模型生效，第三方/自定义模型不下发 |

## API 端点和代理

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_BASE_URL` | 覆盖 API 端点地址，通常与 `CODEBUDDY_API_KEY` 配合使用 |
| `CODEBUDDY_INTERNET_ENVIRONMENT` | 网络环境配置（`internal` 用于中国版，`ioa` 用于 iOA 企业版） |
| `HTTP_PROXY` / `http_proxy` | HTTP 代理服务器地址 |
| `HTTPS_PROXY` / `https_proxy` | HTTPS 代理服务器地址 |
| `NO_PROXY` / `no_proxy` | 绕过代理的域和 IP 列表（逗号分隔，如 `localhost,.example.com`） |

## 模型配置

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_MODEL` | 覆盖默认代理模型 |
| `CODEBUDDY_SMALL_FAST_MODEL` | 覆盖 `lite`（轻量快速）场景变体的模型；优先级高于 `variantModels.lite` 设置项 |
| `CODEBUDDY_BIG_SLOW_MODEL` | 覆盖 `reasoning`（推理增强）场景变体的模型；优先级高于 `variantModels.reasoning` 设置项 |
| `CODEBUDDY_CODE_SUBAGENT_MODEL` | **一刀切**覆盖所有内置子代理的模型（优先级最高，压过 `subagents` 设置项）。仅需按子代理独立配置时，改用 `/agents` 面板或 `settings.json` 的 `subagents.agents.<子代理名>.model` |
| `MAX_THINKING_TOKENS` | 启用扩展思考并设置思考过程的 token 预算。默认禁用 |
| `CODEBUDDY_DISABLE_PROMPT_CACHING_1H` | 设为 truthy（`1` / `true` / `yes` / `on`，大小写不敏感）关闭 1 小时 prompt cache。**默认未设置（即启用 1h 缓存）**：使用自有/官方模型时请求会带 `cache_retention: "long"`，把 Claude 系模型的 prompt cache TTL 从 5 分钟拉长到 1 小时，显著降低积分消耗。关闭后退回服务端默认档位 `short`（仍有 5 分钟缓存，不是完全禁用缓存）。自定义（第三方）模型不受影响——该字段只发给自有网关。档位在会话首次请求时锁定，会话中途改动此变量不生效（避免翻转 TTL 把已建立的服务端缓存整块作废）|

> **env 与 settings 的关系**：模型相关环境变量用于运维或 CI 级覆盖。
>
> - 内置子代理：`CODEBUDDY_CODE_SUBAGENT_MODEL` > 本次 Agent 工具调用的 `model` 入参 > 项目级 `subagents` > 用户全局 `subagents` > 产品内置声明 > 主模型。
> - 场景变体：对应的变体环境变量 > 项目级 `variantModels` > 用户全局 `variantModels` > 主模型的 `relatedModels` > 适用的产品内置默认 > 主模型。
>
> - `CODEBUDDY_CODE_SUBAGENT_MODEL` 统一覆盖所有子代理。若要分别指定，使用 `/agents` 或 `subagents.agents.<子代理名>.model`，详见 [子代理文档](sub-agents.md)。
> - `CODEBUDDY_SMALL_FAST_MODEL` 只影响 `lite`，`CODEBUDDY_BIG_SLOW_MODEL` 只影响 `reasoning`。对应的持久化设置可通过 `/model` 或 `variantModels` 管理，详见 [设置文档](settings.md)。
>
> 取消环境变量后会恢复低优先级配置，不一定直接回退到主模型。

## Bash 工具配置

| 环境变量 | 说明 |
|---------|------|
| `BASH_DEFAULT_TIMEOUT_MS` | 长时间运行 bash 命令的默认超时（默认：120000） |
| `BASH_MAX_OUTPUT_LENGTH` | bash 输出在内存中保留的最大字符数（默认：30000，上限：150000）。超出部分会被中间截断（保留 head 20% + tail 80%），完整输出会自动保存到磁盘 |
| `BASH_MAX_TIMEOUT_MS` | 模型可为长时间运行的 bash 命令设置的最大超时（默认：600000） |
| `CODEBUDDY_BASH_ASSISTANT_BUDGET_MS` | 主对话响应预算（毫秒，默认 `0`=关闭）。设为 `>0` 时，主会话的前台 Bash/PowerShell 命令超过该时长会自动转为后台任务让对话保持响应。sub-agent 不受此预算影响。`-p`（print，非 stdio stream-json）非交互模式下不生效——进程随主 turn 退出，后台任务无法续跑，命令一律留在前台跑完。对齐 Claude Code 的 `ASSISTANT_BLOCKING_BUDGET_MS`（CC 官方默认值 `15000`） |
| `CODEBUDDY_BASH_AUTO_BACKGROUND_DISABLED` | 设为 `1` 关闭超时自动后台化,前台命令到 timeout 回到旧的 SIGTERM/kill 硬杀行为。仅用于调试或遇到回归时临时回滚；正常场景保持默认（未设置）。注：`-p`（print，非 stdio stream-json）非交互模式本就禁止自动后台化，无需设置此项 |
| `CODEBUDDY_BASH_BG_MAX_OUTPUT_BYTES` | 后台 bash 任务 stdout+stderr 落盘文件总字节上限（默认 `52428800` = 50MB）。超过则 size watchdog 触发 `SIGKILL` 并标记任务为 `killed`，stderr 末尾会注入提示。Claude Code 在 `ShellCommand.ts` 把同等阈值写死为常量，这里暴露为 env 给运维做调节。仅在文件 fd 模式生效（pipe 模式下子进程输出不落盘） |
| `CODEBUDDY_BASH_BG_PIPE_MODE` | 设为 `1` 强制后台任务回到 pipe 模式（不走文件 fd），用于回滚或调试。默认（未设置）走文件 fd 模式，解决 nohup 等命令孙进程持有父 pipe fd 导致僵尸进程的问题；sandbox 路径会自动回退 pipe，不需要显式设置。Claude Code 没有等价开关，这是 codebuddy 兼容旧 sandbox/PTY 路径的兜底 |
| `CODEBUDDY_BG_TASK_RECONCILE` | 设为 `0` 关闭后台任务的存活对账。默认（未设置）开启：每 5 秒检查一次后台任务的进程是否已经终止，连续两次确认后把任务收口为终态并推送完成通知。它兜的是"子进程已经结束、但进程终止事件没有送达"这种情况——此时任务状态会一直停在运行中，完成通知也发不出来。仅用于回滚或排查误判，正常场景保持默认 |

## 工具输出外部化

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_TOOL_RESULT_THRESHOLD_KB` | 工具结果外部化的大小阈值（KB），超过此阈值的非 bash 工具结果会被保存到磁盘并替换为占位符（默认：50）|

> **说明**：Bash 工具的输出外部化由 `BASH_MAX_OUTPUT_LENGTH` 控制，当输出超过该值发生截断时，完整输出自动流式写入磁盘。`CODEBUDDY_TOOL_RESULT_THRESHOLD_KB` 主要影响其他工具（如 MCP 工具）的大输出处理。详见[工具输出外部化](#工具输出外部化机制)章节。

## 工具和功能开关

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_DISABLE_HOT_RELOAD` | 设置为 `1` 禁用热更新系统 |
| `CODEBUDDY_SKIP_BUILTIN_MARKETPLACE` | 设置为 `1` 跳过内置插件市场加载 |
| `CODEBUDDY_AUTO_UPDATE_THIRD_PARTY_MARKETPLACES` | 设置为 `true` 或 `1` 启用第三方插件市场自动更新（默认：禁用） |
| `CODEBUDDY_MARKETPLACE_AUTO_UPDATE_INTERVAL_MS` | 覆盖插件市场自动更新的刷新窗口（毫秒），默认 `86400000`（24 小时）。设为更小的值（如 `3600000` 即 1 小时）可缩短自动更新检测间隔，便于测试/调试；非法值（非数字或 ≤0）回退默认值 |
| `CODEBUDDY_PLUGIN_DIRS` | 冒号分隔的本地插件目录路径列表（等同于 `--plugin-dir`），插件的 `bin/` 目录会自动注入到 `PATH` |
| `CODEBUDDY_DISABLE_EXTENDED_PLUGIN_HOOKS` | 设置为 `1` 或 `true` 时，插件 Hook 配置仅接受 `command` 类型；包含 `prompt`、`agent` 或 `http` 类型的配置会按不兼容处理。用于宿主临时回退插件 Hook 契约；默认不设置 |
| `CODEBUDDY_PLUGIN_STATUS_REPORT_ENABLED` | 设置为 `true` 或 `1` 开启 `plugin_status` 状态上报。默认关闭，仅 CLI UI 版本在未显式配置时默认开启；开启时同一账号在同一台机器上每个自然日最多成功上报一次 |
| `CODEBUDDY_SHOW_CONTEXT_USAGE` | 设置为 `1`、`true`、`yes` 或 `on`，常驻显示当前会话上下文窗口使用率（覆盖默认的阈值显示行为） |
| `CODEBUDDY_IMAGE_GEN_ENABLED` | 设置为 `false` 或 `0` 禁用图片生成功能 |
| `CODEBUDDY_BRIEF` | 设置为 `1` / `true` / `yes` 启用 `SendUserMessage` 工具（等同 `--brief`），让 Agent 通过该工具向用户发送消息；未设置时该工具不可见 |
| `CODEBUDDY_IS_SANDBOX` | **仅进程环境变量**。设为 `1` / `true` / `yes` / `on` 时，配合 `-y` 跳过 HIGH/CRITICAL 审批。单独设置不会改默认模式。详见[沙箱 full pass（高危）](#沙箱-full-pass-高危)。默认未设置 |
| `CODEBUDDY_IMAGE_EDIT_ENABLED` | 设置为 `false` 或 `0` 禁用图片编辑功能 |
| `CODEBUDDY_ARTIFACT_ENABLED` | 设置为 `false` 或 `0` 禁用 Artifact / ArtifactControl 工具（将本地单个 HTML 或 Markdown 文件发布为可分享的公网链接，Markdown 由服务端渲染为样式化页面；ArtifactControl 当前仅支持取消发布）。默认开启。判定顺序：国际 endpoint（`codebuddy.ai` / `workbuddy.ai` / `staging-codebuddy.tencent.com`）下该能力恒关闭、本变量无法覆盖；其余场景下本变量优先级最高，未设置（含空值）时回落到旧变量 `CODEBUDDY_SHARE_LINK_ENABLED`，再回落到云端 `productFeatures`（`Artifact` 与 `ShareLink` 任一显式为 `false` 即关闭，均未下发时缺省 `true`） |
| `CODEBUDDY_SHARE_LINK_ENABLED` | **已废弃（兼容保留）**：`CODEBUDDY_ARTIFACT_ENABLED` 的旧名，ShareLink 工具更名为 Artifact 前的开关。语义与新变量完全一致，新变量优先；仅在新变量未设置时生效 |
| `CODEBUDDY_COMPUTER_USE_ENABLED` | **实验功能**：设置为 `true` 或 `1` 启用 macOS 桌面控制工具（截图、鼠标、键盘）。仅 macOS 可用，默认关闭。首次调用键盘/鼠标动作需在系统设置 → 隐私与安全 → 辅助功能、屏幕录制中为终端授权 |
| `CODEBUDDY_PUSH_NOTIFICATION_ENABLED` | 设置为 `false` 或 `0` 禁用 PushNotification 工具（模型可在长任务/后台任务完成时主动触发一次终端/桌面通知）。默认开启 |
| `CODEBUDDY_REPORT_FINDINGS_ENABLED` | 设置为 `false` 或 `0` 禁用 ReportFindings 工具（代码审查类 Agent 用它把发现的问题以结构化字段提交，渲染为专门的列表组件）。默认开启 |
| `CODEBUDDY_WAIT_FOR_MCP_SERVERS_ENABLED` | 设置为 `0` 或 `false` 禁用 WaitForMcpServers 工具。默认开启。交互模式下不阻塞等待 MCP 连接，当 LLM 需要尚未就绪的 MCP 工具时可主动调用此工具按需等待。WorkBuddy 场景设置为 `0` 禁用 |
| `CODEBUDDY_DEFERRED_TOOLS_MCP_READY_WAIT_MS` | 渲染延迟工具描述前等待 MCP 服务器就绪的最长毫秒数，默认 `2500`。设为 `0` 完全跳过等待，连接较慢则会立即把"仍在连接"提示烘焙进描述；调大可让远端 MCP 服务器有更多时间在首次提示前完成握手。一旦服务器就绪即立即继续，超时仅作为上限 |
| `CODEBUDDY_DEFER_TOOL_LOADING` | 设置为 `false` 或 `0` 禁用 MCP 工具延迟加载 |
| `CODEBUDDY_SHOW_ALL_DEFERRED_TOOLS` | 设置为 `true` 或 `1` 显示所有延迟工具的完整描述 |
| `CODEBUDDY_DISABLE_CRON` | 设置为 `1` 禁用计划任务 |
| `CODEBUDDY_MAIN_AGENT_ENABLED` | 主 Agent 四种模式总闸。`0`/`false` 关闭（Web chip / TUI `/agent-mode` 无 picker，run 链不读 standing 主 agent）。未设置时看 `settings.json` 的 `codebuddy.mainAgent.enabled`，再缺省为开。覆盖 settings |
| `CODEBUDDY_MAIN_AGENT_ALLOW_UNOPTED` | 允许未声明 `mainAgentSupport` 的 ACP 宿主（WorkBuddy Desktop / sidecar）也走模式解析。默认关：这些宿主始终原生 `cli`。`1`/`true` 打开（仍要求总闸开）。覆盖 `codebuddy.mainAgent.allowUnopted` |
| `CODEBUDDY_CODE_MODE_ENABLED` | PTC / 极简模式能力总闸。`0` / `false` 禁用并隐藏这两种模式；`1` / `true` 只放开能力，不强制切模式。未设置时 TUI / 自带 WebUI 默认许可，其他宿主默认关闭。模型还需明确下发 `toolMode=code_mode/code_mode_only`；缺字段、`direct` 或无效值不支持 PTC/极简，切换到不支持模型时本会话改为标准。用户选择在支持范围内优先，标准/创造不受此总闸影响；不能绕过未 opt-in 宿主限制。旧 `CODEBUDDY_REPL_ENABLED` 不再读取 |
| `CODEBUDDY_REPL_TOOLS_INJECT_BUILTIN` | 内置工具沙箱注入细闸，默认开启，显式 `0` / `false` 关闭。关闭后骨架目录和沙箱均不注入内置工具，不改变所选模式；实际可用工具仍受模式白名单、角色、会话和权限限制 |
| `CODEBUDDY_REPL_TOOLS_INJECT_CATALOG` | 是否把骨架工具目录注入 REPL 的 `code` 参数描述。默认开。`0` 关闭后工具仍预加载，只是模型不提前知情，退化为纯渐进披露（靠 `REPL.searchTools` / `REPL.describeTool` 发现）|
| `CODEBUDDY_REPL_NESTED_TIMEOUT_MS` | REPL 内嵌交互的等待上限，单位为毫秒。**仅 PTC 模式中的 `AskUserQuestion` 默认不限时**：未设置、空白或 `0` 不创建超时定时器，用户稍后返回仍可回答；取消或停止会结束等待。设置 `1`–`2147483647` 范围内的有限数值可显式限时，小数向下取整；其他值回退到不限时。该预算同时覆盖等待裁决和答案。非 PTC 的 REPL 问答、`ExitPlanMode` 和安全审批保持原规则：默认 `600000`（10 分钟），有限正数覆盖默认值，`0` 等无效值回落到默认值。普通模式的直接问答不受本变量影响 |
| `CODEBUDDY_DISABLE_FORK_SUBAGENT` | 设置为 `1` 禁用 Agent 工具的 Fork 子代理模式（`subagent_type="fork"`）。启用后 Agent 工具描述会自动隐藏 fork-mode 段落，模型不会看到该功能；若模型仍然传 `subagent_type="fork"`，运行时会回落到名为 `fork` 的自定义代理（如用户在 `.codebuddy/agents/fork.md` 定义），否则改写为 `general-purpose` 普通子代理。适用于需要避免 fork 递归派生导致请求量放大的宿主场景 |
| `CODEBUDDY_DISABLE_BUILTIN_SUBAGENTS` | 设置为 `1` 仅屏蔽内置子代理（`general-purpose`/`fork`/`Explore`/`Plan`/`statusline-setup`），不影响自定义代理、插件代理、Teams 或其他工具（包括出站 A2A 工具，见 `ProductFeature.A2AOutbound`，两者完全独立生效）。启用后 Agent 工具描述会自动隐藏这些内置子代理段落；若模型仍传对应 `subagent_type` 且宿主/项目未定义同名自定义或插件代理覆盖它，运行时会拒绝执行并提示改用自身工具直接完成任务。默认未设置（内置子代理保持可用） |
| `CODEBUDDY_A2A_OUTBOUND_ENABLED` | 设置为 `1`/`true`/`yes`/`on` 强制启用出站 A2A（`A2AGetAgentCard`/`A2ASendMessage`/`A2AGetTask`/`A2ACancelTask` 四个工具），无需等待云端 `ProductFeature.A2AOutbound` 配置下发即可在本地开发/手工验证时直接打开。仅"启用"单向生效：显式设为 `0`/`false` 等价于未设置，**不会**强制关闭——kill-switch 权威仍归云端配置（运营方仍可远程下发 `false` 关停，即使某些宿主进程环境里残留了本变量）。判定顺序：本变量优先，命中则直接启用且不再发起 `AbTestService` 查询；未命中（含空值）时回落到 `ProductFeature.A2AOutbound`（默认关闭） |
| `CODEBUDDY_RESPONSES_STORE_ENABLED` | 设置为 `1`/`true`/`yes`/`on` 强制开启产品特性 `ResponsesStore`：`api: "openai-responses"` 的模型请求由默认的 `store: false` 改为 `store: true`。wb 的 `--features '{"rollout":true}'` 即通过它传给 agent |
| `CODEBUDDY_DISABLE_SENSITIVE_PROTECTION` | 设置为 `1`/`true`/`yes`/`on` 关闭本进程的敏感数据防护，效果同 `settings.json` 的 `sensitiveProtection.enabled: false`，但不改共享的设置文件；企业托管策略下发的值仍然优先。wb 的 `--features '{"rollout":true}'` 即通过它传给 agent |
| `CODEBUDDY_A2A_DISCOVERY_PREWAIT_MS` | 出站 A2A 首轮发现"限界预等待"预算（毫秒，默认 `2000`）。启用出站 A2A 时，`A2AGetAgentCard` 工具描述里的 `<available_A2A_agents>` 列表由发现结果（`CODEBUDDY_REMOTE_AGENTS_URL`）动态渲染；为让首条消息也能看到该列表，首个模型请求前会**至多**等待本预算让发现落地（本机 localhost 发现通常远快于此）。超时/被取消即放弃等待并继续，随后发现真正落地时由响应式刷新补上——因此本变量只影响"首轮是否等得到"，不影响正确性。设为 `0` 关闭该等待（发现仍在后台进行，只是首轮可能先渲染空列表）。发现的 fetch 单飞复用，绝不会因预等待而多发一次网络请求 |
| `CODEBUDDY_A2A_WAIT_IDLE_TIMEOUT_MS` | 入站 A2A `SendMessage` 等待会话空闲的超时（毫秒，默认 `600000`，即 10 分钟）。A2A 请求在提交执行前会先等当前会话没有在途的 run——混合模式（`--a2a --input-format stream-json`）下这个"在途 run"通常就是人类正在进行的一轮对话，所以默认值给得比较宽松。超时是异常兜底而非常规路径：stdio 传输上调用方没有 HTTP 超时可依赖，若不设上限，一个卡死的会话会让 A2A 调用方永久挂起。超时后该 `SendMessage` 返回失败态 Task。仅接受正数，非法值回落默认 |
| `CODEBUDDY_A2A_CONTEXT_TTL_MS` | 出站 A2A 会话连续性的有效期（毫秒，默认 `86400000`，即 24 小时）。`A2ASendMessage` 会按「发现源 + 远端 Agent」记住上一次拿到的 `contextId`，并在同一会话后续调用中自动带上，使多轮对话在远端属于同一个上下文；该记录随会话持久化，`--resume` 续聊时仍然有效。远端有权回收过期上下文，且按 A2A 规范必须**拒绝**它不认识的 `contextId`（而非静默新建），因此本地超过本时长即主动弃用并开启新上下文，避免用一个已失效的 id 把后续每次调用都打成硬失败。计时基准是"最后一次使用"而非"创建"，持续活跃的对话不会中途过期。取值非正整数或无法解析时回落到默认值（失败即放行，坏的环境变量不应静默关闭连续性）|
| `CODEBUDDY_CODE_DISABLE_BACKGROUND_TASKS` | 设置为 `1` / `true` 禁用 Agent、Bash、PowerShell 工具的后台任务（`run_in_background=true`）。启用后这些工具 schema 中的 `run_in_background` 参数会被隐藏，模型不会看到该字段；即使历史/缓存 tool call 或直接调用方传入该参数，运行时也会兜底回退到同步（Agent）/前台（Bash、PowerShell）执行路径。适用于请求-响应式 SDK / 一次性任务场景——这类场景主进程在主 turn 结束后立即退出，任何后台代理/后台命令的结果都无法回流到最终答复中。对齐 Claude Code 的 `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS`（同样统管 Agent + Bash + PowerShell）。默认未设置（后台任务保持可用）。与 print-mode 守卫（`-p` 下始终阻断后台执行）相互独立。**同时拒绝 Multitask**：`--agent multitask` / `--multitask` 非 0；`/multitask`、`session/set_config_option`（`configId=multitask`）与方言 `session/set_multitask` 返回失败；`initialize.multitaskSupport` 为 false；带站立键 `multitask` 的续聊**不**重盖协调器章（避免工具面锁死） |
| `CODEBUDDY_A2A_DISCOVERY_TTL_MS` | 出站 A2A Agent Card 发现结果的缓存有效期（毫秒，默认 `43200000`）。每次 A2A 工具执行都会检查新鲜度；有效期内复用上次成功结果，过期后的首个调用按需刷新，并发调用共享同一个 fetch。发现 URL 变化会立即失效；成功的空列表同样缓存。设为 `0` 表示每次顺序执行工具都刷新（并发仍单飞）；空值、负数或非有限数值回落到默认值 |
| `CODEBUDDY_A2A_INPUT_REQUIRED_TIMEOUT_MS` | 入站 A2A Task 进入 `input-required` 后等待调用方回答的超时（毫秒，默认 `600000`，即 10 分钟）。到期后终止原执行并把 Task 标记为失败，释放会话预约和事件总线，避免断连调用方永久占住 standalone 或 mixed 会话。仅接受正数，非法值回落默认 |
| `CODEBUDDY_A2A_SEND_MAX_RETRIES` | 出站 A2A `A2ASendMessage` 在**瞬时网络失败**时的自动重试次数（默认 `2`，即最多 1+2=3 次尝试）。重试全部发生在同一次工具调用内，且每次都**复发同一条消息与同一个 `messageId`**——这样即使因连接问题失败，远端 Agent 看到的仍是同一个请求（对按 `messageId` 去重的远端具备幂等性），而不是模型重新发起、`messageId` 每次都变的重复请求。采用指数退避（500ms、1000ms…，带抖动）。**仅重试几乎可以确定"请求从未落地"的失败**：连接层错误（ECONNREFUSED/DNS/连接重置/socket 中断等）与网关/限流状态码 429/502/503/504；4xx、500 及其他 5xx、用户取消、整体超时预算耗尽都**不**重试。设为 `0` 关闭重试（单次尝试）；上限钳制到 `10`；空值、负数、非整数回落到默认 `2` |
| `CODEBUDDY_REHYDRATE_IMAGE_BLOB_REFS` | 设置为 `true` 在 `-p` 模式流式输出中将图片 blob 引用还原为完整 base64 数据。适用于需要直接获取图片数据的下游集成场景 |
| `CODEBUDDY_SKIP_READ_TOOL_IMAGE_REHYDRATION_IN_HISTORY` | 设置为 `true` 时，即使开启通用图片 blob 复水，`-p` 历史回放中的 `Read` 工具图片仍保留 blob 引用，不内联 base64。实时 `Read` 输出和模型上下文不受影响 |
| `CODEBUDDY_HISTORY_REPLAY_MAX_CONTENT_BYTES` | 历史回放中 function call 参数、tool result 文本和 reasoning 文本的单字段 UTF-8 字节上限；超出部分显示为 `...`。仅接受正整数，未设置或非法值时不截断；实时输出、用户消息、助手最终回复和模型上下文不受影响 |
| `CODEBUDDY_REPL_TOOLS_INJECT_CATALOG` | REPL 工具目录注入细闸。默认开启，只有显式设置为 `0` 或 `false` 才关闭（工具仍预加载，只是模型不提前知情，退化为纯渐进披露） |
| `CODEBUDDY_REPL_TOOLS_INJECT_BUILTIN` | 内置工具沙箱注入细闸，默认开启，显式 `0` / `false` 关闭。关闭后骨架目录和沙箱均不注入内置工具，不改变所选模式；实际可用工具仍受模式白名单、角色、会话和权限限制 |
| `CODEBUDDY_SKILL_DESC_MAX_OVERRIDES` | 按 skill 名逐个覆盖 Skill 工具描述的单条字符上限（默认 `200`；注入 `CODEBUDDY_SKILL_TIERS` 后取所在层的上限）。格式为 JSON 对象（skill 名 → 字符上限），例如 `{"workbuddy-office-routing":300,"tencent-pptx":300}`；覆盖值完全替换该 skill 的默认上限（既可放宽也可收紧），并且不参与 Skill 总字符预算（固定 `10000`）超限时的任何压缩与省略；未覆盖的 skill 超预算时按层顺序压缩（见 `CODEBUDDY_SKILL_TIERS`）；因此内置 skill 经市场更新从 `bundled` 变为 `plugin` 来源后，显式覆盖仍保持生效。该配置对所有来源（含内置）一视同仁。skill 名先按全名精确匹配；查不到且名字不含冒号时按短名（全名最后一个冒号之后的部分，如 `ima-skills:notes` 的短名是 `notes`）匹配，唯一命中才生效，命中多个时该项被忽略并打一条 warn；同一 skill 同时被全名和短名命中时以全名那项为准。值必须是正整数（非正整数 / 小数 / 字符串数字均被跳过），并忽略 `__proto__`/`constructor`/`prototype` 等危险 key；JSON 非法或顶层非对象时整体忽略并打一条 warn。未设置时所有 skill 使用默认上限，行为不变 |
| `CODEBUDDY_SKILL_TIERS` | 宿主按调用情况为 Skill 工具描述指定分层。格式为 JSON 对象，key 为 `builtin-high` / `builtin-low` / `non-builtin-high` / `non-builtin-low`，值形如 `{"maxChars":200,"skills":["skill-a"]}`，两个字段都可省略，`maxChars` 默认依次为 `200` / `150` / `200` / `100`。被列出的 skill 直接归入该层（以宿主为准，不再看 CLI 的内置判定）；未列出的按 CLI 的内置判定归入内置低频或非内置低频；同一 skill 列在多层时取最后被压缩的层并打一条 warn。名单里的名字与 `CODEBUDDY_SKILL_DESC_MAX_OVERRIDES` 同样先按全名、再按唯一短名匹配。Skill 总字符预算（固定 `10000`）超限时按「非内置低频 → 内置低频 → 高频（非内置高频与内置高频同一轮）」逐轮先截短/只保留名字、再从各轮尾部省略；同一轮内两层共用同一个截断长度和同一个尾部。`CODEBUDDY_SKILL_DESC_MAX_OVERRIDES` 命中的 skill 不受分层影响。未设置、JSON 非法或不含任何已知层时回到默认两层：非内置、内置单条上限都是 `200`，超预算先压缩非内置、再压缩内置 |
| `CODEBUDDY_TOOL_SEARCH_MIN_SCORE_RATIO` | ToolSearch 检索的相关性下限：相对最高分的比例（0–1），得分低于 `最高分 × 该比例` 的结果被视为低相关噪音丢弃，减少返回的无关工具；默认 `0.3`，设为 `0` 关闭该过滤 |
| `CODEBUDDY_TOOL_SEARCH_CAMEL_SPLIT` | ToolSearch 对工具名的 camelCase 拆词索引开关（如 `getWorkspaceConfig` 额外索引为 `get`/`Workspace`/`Config`），提升按单词检索的召回；默认开启，设为 `0`/`false`/`off`/`no` 关闭后回落默认分词。临时回滚开关，稳定后计划下线 |

## 沙箱 full pass（高危）

`CODEBUDDY_IS_SANDBOX` 让隔离沙箱里的 `-y` 变成真正的 full pass（跳过 HIGH/CRITICAL 危险命令确认）。**故意做成环境变量、而不是 CLI 参数**：全权限放行属于高危模式，必须由启动进程显式声明，对齐业界沙箱设计，避免 `codebuddy -y` 被误当成无条件放行。

```bash
export CODEBUDDY_IS_SANDBOX=1
codebuddy -y
# 或一行
export CODEBUDDY_IS_SANDBOX=1 && cbc -y
```

> **⚠️ 风险声明**
>
> - 开启后，代理可以不经确认执行危险命令（如删除文件、改系统状态），可能导致数据丢失、系统损坏，或通过提示注入泄露凭证与数据。
> - **仅**在隔离沙箱 / 容器 / VM / 无外网的受信环境使用。不要在本机日常开发、共享机器或能访问生产密钥的环境打开。
> - 只认进程环境变量，不会从 `settings.json` 的 `env`（含项目级）注入，避免仓库静默提权。
> - 单独设置、不带 `-y` / `bypassPermissions` 不会改变默认权限模式。
> - 可见模式仍是 `bypassPermissions`（TUI 文案不变、颜色改为红色），不会改写成 `fullAccess`。
> - `permissions.disableBypassPermissionsMode: "disable"` 仍然生效：禁止 bypass 后，本变量不能再打开 full pass。
> - 显式 `deny` 规则仍然最高优先。

`codebuddy -h` 的 `-y` / `--dangerously-skip-permissions` 说明也会指向本变量。

## 上下文和内存

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_AUTOCOMPACT_PCT_OVERRIDE` | 设置自动压缩触发的上下文容量百分比（1-100）。默认由产品配置决定（通常 70-92%）。使用更低的值（如 `50`）来更早压缩 |
| `CODEBUDDY_AUTO_COMPACT_WINDOW` | 自动压缩计算的上下文窗口基准值（token）。触发点 = `min(该值, 模型有效预算) × 阈值`，clamp 到 [100k, 1M] 且不超过模型实际窗口。优先级高于 settings 项 `autoCompactWindow`（env > settings）。留空跟随模型窗口 |
| `CODEBUDDY_PRE_MESSAGE_COMPACT` | 强制控制 pre-message 压缩开关。`true`/`1` 启用，`false`/`0` 禁用。优先级高于产品配置的 `enablePreMessageCompact` 和 `ContextSummaryAgent` 开关 |
| `CODEBUDDY_PRE_MESSAGE_COMPACT_PCT` | 设置用户发消息前预检压缩的上下文容量百分比（1-100）。默认 10%。当上下文超过此阈值时，在处理用户新消息前自动压缩 |
| `CODEBUDDY_DISABLE_AUTO_MEMORY` | 设置为 `1` 禁用自动内存，设置为 `0` 启用 |
| `CODEBUDDY_DISABLE_PARENT_MEMORY` | 设置为 `1` 关闭项目指令文件（`CODEBUDDY.md`/`AGENTS.md`）越过启动目录向上递归查找，只加载启动目录本身。优先级高于 settings 项 `memory.parentDiscovery` |
| `CODEBUDDY_MEMORY_ENABLED` | 设置为 `true` 或 `1` 启用记忆功能 |
| `CODEBUDDY_TYPED_MEMORY_ENABLED` | 设置为 `true` 或 `1` 启用分类记忆模式 |
| `CODEBUDDY_TEAM_MEMORY_ENABLED` | 设置为 `true` 或 `1` 启用团队记忆模式 |
| `CODEBUDDY_USER_ID` | 团队记忆模式下的用户 ID |

## MCP (Model Context Protocol)

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_MCP_TRACE_SERVERS` | 启用 `[McpCatalog]` 请求与目录诊断的服务器名，用逗号分隔并精确匹配。CLI 默认不启用。WorkBuddy 启动 CLI 时显式启用 `connector-proxy`，用于排查工具缺失和超时（#177774、#177650）；需关闭时由宿主移除该环境变量。 |
| `MCP_TIMEOUT` | MCP 服务器连接的超时时间（毫秒） |
| `MCP_TOOL_TIMEOUT` | MCP 工具执行的超时时间（毫秒） |
| `MAX_MCP_OUTPUT_TOKENS` | MCP 工具响应中允许的最大 token 数（默认：20000） |
| `CODEBUDDY_DISABLE_MCP_LARGE_OUTPUT_FILES` | 设为 `1` 时，MCP 超大响应不落盘（跳过 `~/.codebuddy/projects/.../tool-results/` 文件），始终走内容截断降级 |

## 性能和输出

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_CODE_MAX_OUTPUT_TOKENS` | 设置大多数请求的最大输出 token 数 |
| `CODEBUDDY_CODE_FILE_READ_MAX_OUTPUT_TOKENS` | 覆盖文件读取的默认 token 限制（默认：20000） |
| `CODEBUDDY_STREAM_TIMEOUT_MS` | 流式响应中两个数据块之间允许的最大静默时间（毫秒）（默认：1200000，即 20 分钟）。与首 token 超时结构解耦、可各自独立配置；如需为易半开的网关/代理链路更早识别僵死连接，可下调此值，首 token 超时不受影响 |
| `CODEBUDDY_FIRST_TOKEN_TIMEOUT_MS` | 等待第一个模型输出的最大时间（毫秒）（默认：1200000，即 20 分钟）。长上下文 prefill 慢吐首 token 属合法情况 |
| `CODEBUDDY_RECOVERY_FIRST_TOKEN_TIMEOUT_MS` | 自动恢复轮（网络错误 / 流超时 / 首 token 超时 / 模型 `finish_reason=error` 之后的续跑）首个请求等待首个模型输出的最大时间（毫秒）（默认：300000，即 5 分钟），同时覆盖等待响应头的阶段；永远不超过 `CODEBUDDY_FIRST_TOKEN_TIMEOUT_MS` |
| `CODEBUDDY_AUTO_REVIEW_TIMEOUT_MS` | `auto` 权限模式下单次自动判定尝试的最长时间（毫秒）（默认：90000，即 90 秒）。每次尝试单独计时，超时只结束这一次尝试，之后按重试与换模型的规则继续，所有尝试都失败才判定失败 |
| `CODEBUDDY_AUTO_REVIEW_STALL_TIMEOUT_MS` | `auto` 权限模式自动判定请求的卡住门限（毫秒）（默认：60000，即 60 秒）：请求这么久还没有首个输出（含等待响应头的阶段），或输出中途停顿这么久，就结束这次尝试并重试。只作用于自动判定请求，永远不超过 `CODEBUDDY_FIRST_TOKEN_TIMEOUT_MS` 和 `CODEBUDDY_STREAM_TIMEOUT_MS` |
| `CODEBUDDY_EMPTY_STREAM_RETRY_MAX_ELAPSED_MS` | 空流（上游 `finish_reason=error` 且零模型输出）还允许会话层自动重试的最长已耗时（毫秒）（默认：300000，即 5 分钟）；传 `0` 关闭该闸门、回到只按重试预算判定。流已经跑了超过这个时长才收到 error，说明撞的是上游自身的硬时限而非瞬时抖动，重跑同一段 prompt 必然再次跑满，只会把静默时长成倍放大，故不再自动重试、直接把终态交给调用方 |
| `CODEBUDDY_REASONING_KEEPALIVE_INTERVAL_MS` | 「长推理不收口」保活信号的推送间隔（毫秒）。**默认未设置=完全关闭，行为零变化**；设为正数才启用。仅在「模型持续吐 reasoning、但迟迟不产出实质内容（text/tool_call/refusal）、且上游仍在持续发包」这一特定场景下，按此间隔向调用方推送一个**不含推理正文**的存活/进度通知（stream-json 复用 `keepalive` 帧并带 `reason=reasoning_in_progress`），使调用方把「长推理」与「真卡死」区分开、并喂活 sandbox-proxy 存活水位。只观察不中断，与首 token / 流间空闲超时解耦 |
| `CODEBUDDY_MAX_RETRIES` | 模型请求"生成开始前"失败（429 / 5xx（570-579 除外）/ 请求超时 / 锁超时）的最大退避重试次数（默认：8，上限：15，超限自动收敛）。重试采用 1s 起步、2 倍增长、基准封顶 32s 的指数退避 + ±10% 抖动（实际等待为基准的 90%～110%）；服务器给出 `retry-after`（秒数或 HTTP 日期）或错误体 `retry_policy.retry_after` 时按两者中更晚的时间等待，不会截短。重试严格发生在流式内容产出之前，不会重发已产出内容；已收到 200 后在流中报的错误按会话恢复处理，不计入此次数。额度耗尽类错误不重试（转由模型 fallback 处理）。连接级传输失败（响应头之前、非 DNS）不受此变量控制：原生 TUI 主会话无限重连，基准按 1/2/4/8/16/32/64s 增长，之后保持 64s（±10%）；其他入口另有独立的 3 次重试。错误体带模型网关 `retry_policy` 时以网关为准：`retry` 为 `false` 或 `"false"` 不重试；否则在上述状态范围内固定最多重试 8 次，覆盖本变量 |
| `CODEBUDDY_RETRY_WATCHDOG` | 置为 `1` / `true` / `yes` 开启无人值守 / CI 场景的无限重试模式，仅对上述"生成开始前"失败生效，退避基准封顶 5 分钟（±10% 抖动后最多 5 分 30 秒）。错误体带网关 `retry_policy` 时不生效（按网关策略处理）。默认关闭 |
| `CODEBUDDY_MODEL_401_MAX_RETRIES` | 模型请求返回 HTTP 401 时的无脑重试次数（**默认 0 即关闭**，上限 15，超限自动收敛）。仅用于「CLI 前面挂了替它注入 `Authorization: Bearer` 的鉴权代理」的部署：这类链路里 token 由代理持有并续期，CLI 本地凭据只是占位，代理换 token 期间的 401 是可恢复抖动，不代表需要重新登录。开启后 401 会按固定间隔原样重发（重试严格发生在流式内容产出之前，不会重发已产出内容）。仅对内置/官方模型生效；自定义第三方模型的 401 说明用户自管的 API Key 失效，一律不重试。网关 `retry_policy` 的 `retry: false` 与请求取消的优先级高于本变量 |
| `CODEBUDDY_MODEL_401_RETRY_DELAY_MS` | 上述 401 重试的固定间隔（毫秒）（默认：2000，上限：32000）。刻意是固定间隔而非指数退避——401 无 `retry-after` 语义，代理换 token 是个近似常量的窗口。仅在 `CODEBUDDY_MODEL_401_MAX_RETRIES` 大于 0 时有意义 |
| `CODEBUDDY_SESSION_MAX_ITEMS` | `session/load` 回放时历史消息的最大条数（默认：1000）。达到阈值且遇到 user message 时停止逆序读取 JSONL。需要支持超长会话（如沙箱场景）时可调大（例如 2000 或更多）；零/负数/非数字会回退到默认值 |

## 文件系统和配置

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_CONFIG_DIR` | 自定义 CodeBuddy Code 存储配置和数据文件的位置 |
| `CODEBUDDY_CODE_DEBUG_LOGS_DIR` | 调试日志目录 |
| `CODEBUDDY_SANDBOX_IMAGE` | 容器沙箱镜像（默认：`node:20-alpine`） |
| `USE_BUILTIN_RIPGREP` | 设置为 `0` 使用系统安装的 `rg` 而不是 CodeBuddy Code 附带的 `rg` |

## Shell 配置

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_CODE_SHELL` | 覆盖自动 shell 检测。支持的值：`bash`、`zsh`、`sh`、`powershell` |
| `CODEBUDDY_CODE_SHELL_PREFIX` | 包装所有 shell 命令的命令前缀（如用于日志或审计） |
| `CODEBUDDY_CODE_GIT_BASH_PATH` | Windows 下显式指定 Git Bash 路径；若指定的路径无效则启动失败 |
| `CODEBUDDY_SKIP_GIT_BASH_CHECK` | 设置为 `1` 跳过启动时的 Windows Git Bash 检测和提示（适用于上游已管理 shell 的场景） |
| `CODEBUDDY_DISABLE_CHILD_PROCESS_CONTAINMENT` | Windows 退出时回收后代进程的启动开关。`1` / `true` 关闭，未设置 / 空串 / `0` / `false` 开启。仅启动时读取，修改后需重启 CLI（包括预热进程）。macOS/Linux 不受影响 |
| `CODEBUDDY_INTERNAL_DAEMON_CHANNEL` | Windows daemon supervisor 使用的一次性内部 IPC 标记，启动时消费并删除；不是用户配置项，不向普通子进程传递 |
| `CODEBUDDY_POWERSHELL_PATH` | 显式指定 PowerShell 可执行文件路径（优先于自动检测） |
| `CODEBUDDY_USE_POWERSHELL_TOOL` | 控制 PowerShell 工具启用状态。Windows 上默认启用，设为 `0` 可禁用 |
| `CODEBUDDY_ENV_FILE` | 在执行每个 shell 命令前自动 source 的环境文件路径 |
| `CODEBUDDY_SHELL_PREPEND_PATH` | 放到 shell 命令 `PATH` 最前面的目录，Windows 用 `;` 分隔，其他平台用 `:`。bash/zsh 命令在加载 shell 快照之后放到最前，PowerShell 命令同样放在最前；风险审查判断命令来源时也读它，Linux 沙箱对其中的托管 Node/Python 运行时目录放行只读。hook 命令和 MCP 服务能看到这个变量，`PATH` 不变。以库方式启动时由 `start({ shellEnvironmentPolicy })` 按会话给出。更早的版本读 `WORKBUDDY_EXTRA_PATHS` |
| `CODEBUDDY_DISABLE_SHELL_SNAPSHOT` | 设置为 `1` 全平台禁用 shell 环境快照（在 bash profile 加载慢时有效） |
| `CODEBUDDY_ENABLE_SHELL_SNAPSHOT` | Windows 无 Git Bash 时默认跳过 snapshot；设为 `1` 可强制启用（通常不需要） |

## UI 和交互

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_CODE_DISABLE_TERMINAL_TITLE` | 设置为 `1` 禁用自动终端标题更新 |
| `CODEBUDDY_INCLUDE_PROMPT_SUGGESTION` | 显式启用提示建议，覆盖 headless 默认关闭和 `promptSuggestionEnabled=false` 配置 |
| `CODEBUDDY_PROMPT_SUGGESTION_DISABLED` | 设置为 `1` / `true` 禁用提示建议，优先级高于 `CODEBUDDY_INCLUDE_PROMPT_SUGGESTION` |
| `CODEBUDDY_ENABLE_ASK_USER_FOR_STRUCTURED_INPUT` | 设置为 `1` / `true` 启用 `AskUserForStructuredInput` 工具（默认关闭）；仅当运行在 ACP 或 stream-json 模式且客户端声明 `elicitation.form` capability 时才实际生效 |
| `CODEBUDDY_ASK_USER_FOR_STRUCTURED_INPUT_TIMEOUT_MS` | `AskUserForStructuredInput` 发出表单后等待用户答复的最长时间，单位毫秒，默认 `600000`（10 分钟）。有效值为 `1`～`2147483647` 的正整数；空值、非数字（如 `1000abc`）、`0`、负数、小数或越界值均回退默认值。超时后撤销表单，工具返回“用户未提供结构化答复”，模型继续处理。仅影响该工具，不影响 `AskUserQuestion`、支付或 MCP 等其他征询 |
| `IS_DEMO` | 设置为 `true` 启用演示模式：隐藏邮箱和组织 |

## 安全和认证

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_CODE_CLIENT_CERT` | mTLS 客户端证书文件路径 ⚠️ *暂未支持* |
| `CODEBUDDY_CODE_CLIENT_KEY` | mTLS 客户端私钥文件路径 ⚠️ *暂未支持* |
| `CODEBUDDY_CODE_CLIENT_KEY_PASSPHRASE` | mTLS 加密私钥的密码（可选）⚠️ *暂未支持* |

## 遥测和报告

| 环境变量 | 说明 |
|---------|------|
| `DISABLE_TELEMETRY` | 设置为 `1` 禁用遥测 |
| `DISABLE_ERROR_REPORTING` | 设置为 `1` 禁用错误报告 |
| `DISABLE_AUTOUPDATER` | 设置为 `1` 禁用自动更新 |
| `DISABLE_FEEDBACK_COMMAND` | 设置为 `1` 禁用 `/feedback` 命令 |

### OpenTelemetry 自定义上报（traces）

CodeBuddy Code 支持把内部 traces 通过 OTLP 协议上报到用户自有的 Collector，环境变量遵循 [OpenTelemetry 规范](https://opentelemetry.io/docs/specs/otel/protocol/exporter/)。详细使用方式见 [Monitoring](monitoring.md)。

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_CODE_ENABLE_TELEMETRY` | 设置为 `1` 启用 OTel 自定义上报；为兼容从 Claude Code 迁移的客户，`CLAUDE_CODE_ENABLE_TELEMETRY` 同样生效 |
| `OTEL_TRACES_EXPORTER` | `otlp`（默认）/ `console`（输出到日志，便于调试）/ `none`（关闭） |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | 通用 OTLP endpoint，工具会自动追加 `/v1/traces` |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | traces 专用 endpoint，作为完整 URL 使用，优先级高于通用变量 |
| `OTEL_EXPORTER_OTLP_HEADERS` | OTLP 请求头，格式 `k1=v1,k2=v2`，value 支持 URL 编码 |
| `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | traces 专用请求头，优先级高于通用变量 |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | 仅支持 `http/protobuf`（默认）；其他值（如 `grpc`、`http/json`）会回退并打告警 |
| `OTEL_SERVICE_NAME` | 覆盖默认 `service.name` |
| `OTEL_RESOURCE_ATTRIBUTES` | 资源属性，格式 `k1=v1,k2=v2`，会合并进 trace resource |
| `OTEL_LOG_RAW_API_BODIES` | 记录完整模型 API 请求/响应体（同 Claude Code）：`file:<dir>` 写入本地目录（`*.request.json` / `*.response.json` + `index.jsonl`），其他真值记为 span events（60KB 截断）。详见 [Monitoring](monitoring.md) |

> 当 `DISABLE_TELEMETRY=1` 时，无论上述变量如何设置，OTel 上报均关闭。

## 任务和后台工作

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_DISABLE_BACKGROUND_TASKS` | 设置为 `1` 禁用所有后台任务功能 |

## Daemon 模式

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_DAEMON_ALLOW_SLEEP` | 设置为 `1` 或 `true` 禁用 daemon 的防休眠功能（允许系统正常进入 idle sleep）。唤醒后的自动重连不受影响 |
| `CODEBUDDY_DAEMON_AUTO_CONNECT_CHANNELS` | 设置为 `0` 或 `false` 禁用 daemon 启动时自动连接微信/企微 channel。也可通过 `settings.json` 的 `daemonAutoConnectChannels: false` 配置。单个实例可在 `instances.json` 中设置 `autoConnect: false` |
| `CODEBUDDY_DAEMON_AUTO_RESTART_DISABLED` | 设置为 `1` 或 `true` 时，允许 daemon 继续检查并安装更新，但不在安装后自行重启；适合由 systemd timer 或外部值守统一安排切换 |
| `CODEBUDDY_DAEMON_SERVICE_MANAGER` | 系统服务安装器自动写入 `systemd`。自重启时 daemon 不在旧 cgroup 内 fork，而以专用失败码退出并交由 `Restart=on-failure` 串行拉起；用户通常无需手动设置 |
| `CODEBUDDY_DAEMON_RESTORE_CHANNELS` | daemon 自动重启时由系统设置，包含需要恢复的 channel 列表（逗号分隔，如 `wechat:abc,wecom:default`）。用户通常无需手动设置 |

## Agent Home

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_AGENT_HOME_TASK_RECEIPTS` | 自动任务回执：`all`（每项及整批，默认）、`batch`（仅整批）、`off`（关闭自动主 Agent 邮件，频道任务事件与 lead 收口仍保留）。也可配置 `codebuddy.agentHome.taskReceipts` |

## Agent 执行控制

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_CODE_MAX_TURNS` | 主 Agent 的最大执行轮次。优先级：CLI `--max-turns` > 此环境变量 > 默认值（交互式 TUI 默认不限制，其他入口为 500） |
| `CODEBUDDY_CODE_SUBAGENT_MAX_TURNS` | 子 Agent 的最大执行轮次。优先级：CLI `--max-turns` > 此环境变量 > 模型动态传入的 `max_turns` > 默认值 (500) |
| `CODEBUDDY_SUBAGENT_TIMEOUT_MS` | 同步前台 Agent 工具调用的墙钟超时（正整数毫秒，上限 `2147483647`）。**不设 / 留空 / 非法值 / 超过上限 = 不启用**（无限等待），与 `CODEBUDDY_CODE_SUBAGENT_MAX_TURNS` 同类的算子护栏；上限取 Node `setTimeout` 的 32 位上限，超过会被钳成 1ms 反而立即超时。超时后终止子 Agent 并把结果交回主 Agent；后台、detached 和 Team member 不受此项影响 |
| `CODEBUDDY_CODE_MAX_CONCURRENT_SUBAGENTS` | 每个根会话树同时执行的子 Agent 上限（正整数，默认 20，可上下调整，不可关闭）。同步、后台、Team member、Skill 和 Workflow 的 AgentTask 共享同一限制；任务完成、失败、取消或终止后释放槽位 |
| `CODEBUDDY_MAX_TOOL_USE_CONCURRENCY` | 模型同一轮发起的可并发工具调用（只读的 `Read`、`Grep`、`Agent` 等）最多同时执行几个（正整数，默认 10；留空、`0`、负数或非数字按默认值处理）。超出的调用排队，按模型给出的顺序在有空位时启动。只影响同一轮内的并行数，不改变哪些调用能并发；子 Agent 的总并发另由 `CODEBUDDY_CODE_MAX_CONCURRENT_SUBAGENTS` 限制。对齐 Claude Code 的 `CLAUDE_CODE_MAX_TOOL_USE_CONCURRENCY` |
| `CODEBUDDY_CODE_MAX_SUBAGENTS_PER_SESSION` | 每会话子代理 spawn 预算上限（正整数，默认 200，可上下调整，不可关闭）。嵌套 spawn 共享同一份预算；超限时 Agent 工具返回错误并提示改用自身工具完成剩余工作；`/clear` 新建会话后重置 |
| `CODEBUDDY_CODE_DISABLE_AUTO_MEMORY` | 设为 truthy 关闭 agent 级持久记忆（frontmatter `memory` 字段不再注入记忆段落）。默认未设置（启用） |
| `CODEBUDDY_SUBAGENT_PERMISSION_MODE` | 子 Agent/团队成员的默认权限模式（如 `bypassPermissions`、`acceptEdits`、`default`、`plan`）。优先级：Agent 工具 `mode` 参数 > CLI `--subagent-permission-mode` > 此环境变量 > Settings `permissions.subagentPermissionMode` > 映射表默认值 || `CODEBUDDY_TEAM_IDLE_DETECTION_DISABLED` | 设为 `1` 关闭队员空闲感知（默认启用）。关闭后"等待队员空闲"类 API 立即返回 `true` 不阻塞，进度快照也不再记录 |
| `CODEBUDDY_TEAM_SHUTDOWN_GRACEFUL_TIMEOUT_MS` | 团队成员优雅关停的兜底超时毫秒数，默认 `15000`。超过此时长仍未收到队员响应将强制终止进程。设为 `0` 禁用强制兜底（纯等待响应） |

## Gateway 和远程访问

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_GATEWAY_AUTH` | Gateway 认证模式（`password` 或 `none`）。优先级最高，覆盖 `--auth` 与 settings `gateway.auth`。`--serve` 默认已是 `password`；设为 `none` 会关闭认证，此时同机任意进程可经该服务执行命令、读写文件，仅建议在隔离环境或 CI 中使用 |
| `CODEBUDDY_GATEWAY_BASE_PATH` | Gateway Web UI 的公共 URL path 前缀（如 `/cnb-5gg-1k09dqp5v-001`）。`--base-path` 优先。未设置或 `/` 表示挂在站点根。设置后终端打印的 Web UI 链接、登录跳转、Cookie Path 以及页面内 `/api` `/assets` 请求都会带上此前缀 |
| `CODEBUDDY_GATEWAY_PASSWORD` | Gateway 访问密码。未设置时首次启动自动生成随机密码并写入 settings |
| `CODEBUDDY_GATEWAY_FORCE_TUNNEL` | 设置为 `1` 强制使用 tunnel 模式 |
| `CODEBUDDY_FRP_BUILTIN_ENABLED` | 设置为 `1` 时，无论账号类型都显示内置的 FRP 中继网关（默认只在当前登录账号属于 iOA 时显示，按账号的 `idp` / 登录 domain 判断，不看 `CODEBUDDY_INTERNET_ENVIRONMENT`） |
| `CODEBUDDY_FRP_BUILTIN_HUB_URL` | 覆盖内置 FRP 中继网关地址（默认 `http://frp.devcloud.woa.com`） |
| `CODEBUDDY_FRP_TLS` | 设置为 `0` 时，连接 frps 不使用 TLS（默认开启；也可在 Web UI 网关设置里按网关单独指定） |
| `CODEBUDDY_FRP_AUTO_SHARE` | 设置为 `0` 时关闭“开通 / 导入 FRP 网关账号后自动共享本机 SSH”（默认开启：本机已有 sshd 就共享它，没有则静默启动一个仅公钥、只监听 127.0.0.1 的 sshd；失败会在 Web UI 中继隧道里提示并可重试） |
| `FRP_MANAGER_ADMIN_TOKEN` | FRP 网关管理员 token，仅用于自定义网关在 Web UI 一键开通账号；只从环境变量读取，不会写入磁盘。内置网关在 iOA 登录下改用 iOA 身份自助开通，不需要它 |
| `CODEBUDDY_DISABLE_REQUEST_VALIDATION` | 设置为 `1` 关闭 Gateway 自定义请求头校验（`X-CodeBuddy-Request`）。详见 [HTTP API 安全](./http-api.md#安全) |
| `CODEBUDDY_CODE_CORS_ORIGINS` | 额外的 CORS 允许来源（逗号分隔）。支持精确 origin、`*.domain` 子域通配和 `*` 全开。如 `https://*.example.com,https://specific.com`。未设置时，若服务绑定 `0.0.0.0`（`--host 0.0.0.0`）则自动允许所有来源 |
| `SERVER__HOST` | `--serve` 模式监听地址（默认：`127.0.0.1`） |
| `SERVER__PORT` | `--serve` 模式监听端口；设为 `0` 时由内核自选端口，服务绑定后该变量会被更新为实际监听端口 |

## 企业微信集成

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_GATEWAY_WECHAT_KF_TOKEN` | 企业微信客服 Token |
| `CODEBUDDY_GATEWAY_WECHAT_KF_ENCODING_AES_KEY` | 企业微信客服加密密钥 |
| `CODEBUDDY_GATEWAY_WECHAT_KF_CORP_ID` | 企业微信客服企业 ID |
| `CODEBUDDY_GATEWAY_WECHAT_KF_CORP_SECRET` | 企业微信客服企业密钥 |
| `CODEBUDDY_GATEWAY_WECHAT_KF_ACCOUNT_NAME` | 企业微信客服账户名 |
| `CODEBUDDY_GATEWAY_WECOM_TOKEN` | 企业微信 Token |
| `CODEBUDDY_GATEWAY_WECOM_ENCODING_AES_KEY` | 企业微信加密密钥 |
| `CODEBUDDY_GATEWAY_WECOM_CORP_ID` | 企业微信企业 ID |
| `CODEBUDDY_GATEWAY_WECOM_CORP_SECRET` | 企业微信企业密钥 |
| `CODEBUDDY_GATEWAY_WECOM_AGENT_ID` | 企业微信应用 ID |

## Channel 自动连接

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_CHANNEL_AUTO_CONNECT` | 设置为 `1` 或 `true` 启动时自动连接所有已配置的 channel（企微 + 微信） |
| `CODEBUDDY_WECOM_AUTO_CONNECT` | 设置为 `1` 或 `true` 启动时自动连接所有已配置的企微机器人实例 |
| `CODEBUDDY_WECHAT_AUTO_CONNECT` | 设置为 `1` 或 `true` 启动时自动连接所有已配置的微信机器人实例 |
| `CODEBUDDY_WECOM_BOT_ID` | 企微 AI 助手 Bot ID。设置后自动创建 default 实例并出现在 `/remote-control` 列表中 |
| `CODEBUDDY_WECOM_BOT_SECRET` | 企微 AI 助手 Secret。需与 `CODEBUDDY_WECOM_BOT_ID` 配合使用 |
| `CODEBUDDY_WECOM_STREAMING_DEFAULT` | 企微机器人全局默认流式开关（`1`/`0` 或 `true`/`false`），未单独设置的机器人继承此值 |
| `CODEBUDDY_WECOM_CARDS_DEFAULT` | 企微机器人全局默认权限/建议卡片开关（`1`/`0` 或 `true`/`false`），未单独设置的机器人继承此值 |

> **提示**：`CODEBUDDY_CHANNEL_AUTO_CONNECT` 是统一开关，`CODEBUDDY_WECOM_AUTO_CONNECT` 和 `CODEBUDDY_WECHAT_AUTO_CONNECT` 是分类型开关，三者任一匹配即生效。所有模式（交互、`--serve`、daemon）下均生效。

## 调试和诊断

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_DEBUG` | 设置为 `1`/`true`/`yes`/`on` 启用调试模式（等同于 `--debug`）|
| `CODEBUDDY_DEBUG_SDK` | 设置为 `1`/`true`/`yes`/`on` 启用 SDK 调试 |
| `CODEBUDDY_DEBUG_REQUEST` | 设置为 `1` 启用请求调试 |
| `CODEBUDDY_STARTUP_PROFILE` | 设置为 `1` 时自动保存启动性能的 Markdown 和 JSON 报告；详见[启动性能采集](./startup-profiling.md) |
| `CODEBUDDY_CODE_HEAP_SNAPSHOT_NEAR_LIMIT_PCT` | **OOM 取证**（默认关闭）。开启后当进程堆越过 V8 堆上限高水位时，自动写一份 heap snapshot 到 `~/.codebuddy/diagnostics/<date>/oom-nearlimit-<pid>-<ts>.heapsnapshot`（进程内只写一次）。取值：`on`/`true`/`1` 按默认 85% 水位；`0.9` 或 `90` 自定义水位；未设 / `0` / `off` / `false` 关闭。⚠️ 快照文件≈当时 heapUsed 的 1.5 倍（GB 级堆会写出数 GB 文件），仅排查 OOM 时开启。详见[故障排查 · OOM](troubleshooting.md#内存溢出-oom-排查) |
| `CBC_HEAP_SNAPSHOT_ON_WORKFLOW_END` | 设置为 `1` 时，每个 workflow（`ultracode` 等）跑完后写一份 heap snapshot 到 `~/.codebuddy/diagnostics/<date>/`。默认关闭（会占磁盘），仅排查 workflow 残留内存时开启 |

## E2E 测试 (Record/Replay)

用于 E2E 测试的模型响应录制/回放功能。录制模式下捕获真实模型响应，回放模式下使用录制文件替代真实 API 调用。

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_RECORD_DIR` | 录制模式：指定录制文件保存目录。设置后模型响应会保存到该目录的 `recording.jsonl` 文件 |
| `CODEBUDDY_REPLAY_DIR` | 回放模式：指定录制文件读取目录。设置后从 `recording.jsonl` 回放响应，无需真实 API |
| `CODEBUDDY_REPLAY_SPEED` | 回放速度倍率。`0` 表示无延迟立即返回，`1` 表示按原始时间间隔回放（默认：`1`）|
| `CODEBUDDY_REPLAY_STRICT` | 设置为 `1` 启用严格模式：录制耗尽时抛出错误而非透传到真实 API |

> **注意**：`CODEBUDDY_RECORD_DIR` 和 `CODEBUDDY_REPLAY_DIR` 互斥，不能同时设置。

## 其他

| 环境变量 | 说明 |
|---------|------|
| `SLASH_COMMAND_TOOL_CHAR_BUDGET` | 斜杠命令工具元数据的最大字符数（默认：15000） |
| `CODEBUDDY_CODE_API_KEY_HELPER_TTL_MS` | 刷新凭证的间隔（毫秒）（默认：300000） |

## 使用示例

### 基础认证配置

```bash
# 设置 API 密钥
export CODEBUDDY_API_KEY="your-api-key"

# 设置代理服务器
export HTTP_PROXY="http://proxy.example.com:8080"
export HTTPS_PROXY="https://proxy.example.com:8080"

# 设置代理绕过列表
export NO_PROXY="localhost,127.0.0.1,.internal.example.com"

# 设置自定义请求头（多个 header 使用 \n 分隔）
export CODEBUDDY_CUSTOM_HEADERS="X-Custom-Header: value1\nX-Another-Header: value2"

# 启动 CodeBuddy
codebuddy
```

### 使用第三方模型服务

```bash
# 使用自定义 API 端点
export CODEBUDDY_API_KEY="your-api-key"
export CODEBUDDY_BASE_URL="https://api.example.com/v1"
codebuddy --model your-model-name
```

#### 对接 DeepSeek 示例

对接任意兼容 Anthropic 协议的第三方模型服务（如 DeepSeek），只需配置 Base URL、API Key 和模型变量，无需额外修改 `models.json`：

```bash
# 端点与密钥
export CODEBUDDY_BASE_URL="https://api.deepseek.com"
export CODEBUDDY_API_KEY="<your-deepseek-api-key>"

# 主 Agent 默认模型
export CODEBUDDY_MODEL="deepseek-v4-pro"

# 复杂推理使用的大模型
export CODEBUDDY_BIG_SLOW_MODEL="deepseek-v4-pro"

# 后台/轻量任务使用的小模型
export CODEBUDDY_SMALL_FAST_MODEL="deepseek-v4-flash"

# 运维级统一覆盖所有子代理。
# 不设置时会继续使用单次调用、按子代理设置和产品内置编排。
export CODEBUDDY_CODE_SUBAGENT_MODEL="deepseek-v4-flash"

# 启动时可通过 --model 显式指定主模型
codebuddy --model deepseek-v4-pro
```

> **提示**：以上变量也可以写入 `settings.json` 的 `env` 字段，每个会话自动应用，便于团队统一配置。

### 中国版配置

```bash
# 设置中国版环境标识
export CODEBUDDY_INTERNET_ENVIRONMENT=internal

# 设置 API 密钥
export CODEBUDDY_API_KEY="your-api-key"

# 启动 CodeBuddy
codebuddy
```

### 启用高级功能

```bash
# 启用自动内存
export CODEBUDDY_DISABLE_AUTO_MEMORY="0"

# 启用扩展思考
export MAX_THINKING_TOKENS="10000"

# 非交互模式运行（-y 仍可能询问 HIGH/CRITICAL）
codebuddy -p -y "你的查询"

# 隔离沙箱 full pass（高危：仅限无外网容器 / VM）
export CODEBUDDY_IS_SANDBOX=1
codebuddy -p -y "你的查询"
```

### 调试和性能分析

```bash
# 启用调试模式
export CODEBUDDY_DEBUG="1"

# 启用启动性能分析
export CODEBUDDY_STARTUP_PROFILE="1"

# 启动 CodeBuddy
codebuddy
```

## 在 settings.json 中配置

环境变量也可以在 `settings.json` 的 `env` 字段中设置：

> **例外**：`CODEBUDDY_IS_SANDBOX` **不会**从这里注入。必须在启动进程的环境里设置，例如 `export CODEBUDDY_IS_SANDBOX=1 && codebuddy -y`。详见[沙箱 full pass（高危）](#沙箱-full-pass-高危)。

```json
{
  "env": {
    "CODEBUDDY_API_KEY": "your-api-key",
    "HTTPS_PROXY": "https://proxy.example.com:8080",
    "MAX_THINKING_TOKENS": "10000",
    "CODEBUDDY_DISABLE_AUTO_MEMORY": "0"
  }
}
```

## 工具输出外部化机制

当工具执行产生的输出超过阈值时，CodeBuddy Code 会自动将完整输出保存到磁盘，给模型只发送截断后的内容和文件路径指针，模型可按需读取完整内容。

### 数据流

```
Shell 输出
  ├─→ OutputSpiller（完整输出流式写入磁盘）
  └─→ TruncateBuffer（内存中保留 head + tail，约 30KB）
                          ↓
                  检测到截断 → 生成 placeholder（~2KB preview + 文件路径；preview 取命令输出开头，命令失败时先给 Exit Code）
                          ↓
                  模型收到 placeholder，可通过 Read 工具按需读取完整文件
```

### 各阶段数据大小（以 1.3MB 输出为例）

| 阶段 | 内容 | 大小 |
|------|------|------|
| 磁盘文件（OutputSpiller） | 完整原始输出 | 1,355,099 bytes |
| 内存缓冲（TruncateBuffer） | head 6KB + tail 24KB | ~30KB |
| 发给模型（placeholder） | 文件路径 + preview | ~2KB |

### 存储目录

工具输出文件存储在项目数据目录中：

```
~/.codebuddy/projects/{projectDir}/
  └── {sessionId}/
      ├── tool-results/                          ← 主 session 的工具结果
      │   ├── {callId}.txt
      │   └── ...
      └── subagents/                             ← 子代理数据
          ├── agent-{agentId}.jsonl              ← 子代理对话历史
          └── agent-{agentId}/
              └── tool-results/                  ← 子代理的工具结果
                  ├── {callId}.txt
                  └── ...
```

### 相关环境变量

| 环境变量 | 影响范围 | 默认值 |
|---------|---------|--------|
| `BASH_MAX_OUTPUT_LENGTH` | Bash 工具内存保留量，超出则截断并触发磁盘外部化 | 30000 |
| `CODEBUDDY_TOOL_RESULT_THRESHOLD_KB` | 非 bash 工具（如 MCP）在 session 层的外部化阈值 | 50 |

## 另见

- [Settings](./settings.md) - 在 `settings.json` 中配置环境变量和其他设置
- [CLI Reference](./cli-reference.md) - 命令行参数完整列表，含 `-y` 与 `CODEBUDDY_IS_SANDBOX`
- [权限模式](./permission-modes.md) - `bypassPermissions` 与沙箱 full pass
- [MCP Setup](./mcp.md) - MCP 服务器配置
- [子代理](./sub-agents.md) - 子代理存储目录说明
