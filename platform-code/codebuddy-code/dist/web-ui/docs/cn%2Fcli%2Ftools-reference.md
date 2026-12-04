# 工具参考

> CodeBuddy Code 可用工具的完整参考，包括权限要求。

CodeBuddy Code 内置一系列工具来帮助理解和修改代码库。下表中的工具名称即为[权限规则](iam.md#工具特定的权限规则)、[子代理工具列表](sub-agents.md)和 [Hook 匹配器](hooks.md)中使用的标识符。

| 工具 | 说明 | 需要权限 |
| :--- | :--- | :------- |
| `Agent` | 生成具有独立上下文窗口的[子代理](sub-agents.md)来处理任务 | 否 |
| `Artifact` | 将本地单个 HTML 或 Markdown 文件发布为 artifact 并返回可分享的公网链接（Markdown 由服务端渲染为样式化页面）。传入 `existingShareLink` 可原地更新同一链接（仅刷新内容，不改动权限）。默认开启，可用 `CODEBUDDY_ARTIFACT_ENABLED` 或云端 `productFeatures.Artifact` 关闭（旧开关 `CODEBUDDY_SHARE_LINK_ENABLED` / `productFeatures.ShareLink` 仍兼容）。原名 `ShareLink`，旧名仅在权限规则（allow/deny、disallowedTools）中仍可匹配；hooks 的 matcher 与 `--tools` 白名单只认新名，需自行更新配置。参见[环境变量](env-vars.md) | 是 |
| `ArtifactControl` | 对 `Artifact` 发布的 artifact 执行控制动作，当前仅支持取消发布（unpublish）：将公开链接设为私密。HTML 页面链接走取消发布；Markdown 文档链接会关闭公开访问并移除协作人。接受完整链接或裸 nodeId。原名 `ShareLinkUnpublish`（兼容范围同 `Artifact`） | 是 |
| `AskUserQuestion` | 向用户提出多选问题，收集需求或澄清歧义 | 是 |
| `AskUserForStructuredInput` | 让客户端把一段受限 JSON Schema 渲染成表单，收集结构化答复（多字段、每字段独立控件）。适合"多个 MCP 授权 / 多字段表单"等超出单/多选表达能力的场景。需 env `CODEBUDDY_ENABLE_ASK_USER_FOR_STRUCTURED_INPUT=1` 且客户端声明 `elicitation.form` capability，否则模型看不到该工具 | 是 |
| `Bash` | 在你的环境中执行 Shell 命令。参见 [Bash 工具行为](#bash-工具行为) | 是 |
| `CronCreate` | 调度定时或一次性任务。默认留在当前会话（退出后失效）。`durable: true` 只是写盘，重启后仍在创建它的会话里执行，不会改投到别的会话；只有显式传入 `agentId` 才进入专属任务会话。持久化需要一次授权。参见[定时任务](scheduled-tasks.md) | durable 任务需要 |
| `CronDelete` | 按 ID 取消定时任务 | 否 |
| `CronList` | 列出当前会话中所有定时任务 | 否 |
| `DeferExecuteTool` | 执行通过 `ToolSearch` 发现的延迟加载工具 | 否 |
| `Edit` | 对文件进行精确的字符串替换编辑 | 是 |
| `EnterPlanMode` | 切换到计划模式，在编码前设计实现方案 | 否 |
| `EnterWorktree` | 创建隔离的 [git worktree](worktree.md) 并切换到其中 | 是 |
| `ExitPlanMode` | 提交计划供用户审批并退出计划模式 | 是 |
| `Glob` | 基于 glob 模式查找文件 | 否 |
| `Grep` | 在文件内容中搜索正则表达式模式 | 否 |
| `ImageGen` | 根据文本描述生成图片，支持文生图和图生图 | 是 |
| `LeaveWorktree` | 退出 worktree 会话并返回原始目录 | 是 |
| `ListMcpResources` | 列出已连接 [MCP 服务器](mcp.md)暴露的所有资源/模板，可选按服务器名过滤 | 否 |
| `LSP` | 通过语言服务器提供代码智能。文件编辑后自动报告类型错误和警告。还支持跳转定义、查找引用、获取类型信息、列出符号、查找实现、追踪调用层级等导航操作。需要[代码智能插件](plugins.md)及其语言服务器二进制文件 | 否 |
| `MultiEdit` | 在单个原子操作中对同一文件执行多步编辑 | 是 |
| `NotebookEdit` | 修改 Jupyter notebook 单元格内容 | 是 |
| `NotebookRead` | 读取 Jupyter notebook 单元格内容，可指定 `cell_id` 读单个 cell | 否 |
| `PowerShell` | 在 Windows 上执行 PowerShell 命令。仅 Windows 可用，参见 [PowerShell 工具行为](#powershell-工具行为) | 是 |
| `PushNotification` | 发送终端/桌面通知，用于长任务或后台任务完成时提醒用户。延迟加载工具，参见[环境变量](env-vars.md) | 否 |
| `Read` | 读取文件内容，支持图片、PDF 和 Jupyter notebook。每次成功读取都会返回本次行区间与文件总行数，截断语义见 [Read 工具行为](#read-工具行为) | 否 |
| `REPL` | 在隔离沙箱中执行 JavaScript 编排工具调用。PTC / 极简模式下这是模型面**唯一**直连工具；沙箱内 Bash 返回 `{ stdout, stderr, exitCode, signal }`，Agent 返回 `{ taskId }`，TaskOutput 返回 `{ status, taskId, content }`。受 `CODEBUDDY_CODE_MODE_ENABLED` 控制，参见[环境变量](env-vars.md) | 是 |
| `ReadMcpResource` | 按 server + URI 读取指定 MCP 资源的内容，配合 `ListMcpResources` 使用 | 是 |
| `ReportFindings` | 将代码审查发现的问题以结构化字段（文件、摘要、失败场景、可选分类）提交，渲染为专门的列表组件而非纯文本。延迟加载工具，参见[环境变量](env-vars.md) | 否 |
| `SendMessage` | 在 [Agent 团队](agent-teams.md)中向队友发送消息 | 否 |
| `SendUserMessage` | 向用户发送面向阅读的消息（支持 markdown、附件、`status` 意图标签）。仅在 Brief 模式（`--brief` 或 `CODEBUDDY_BRIEF`）下可见，参见[环境变量](env-vars.md) | 否 |
| `Skill` | 在主对话中执行 [Skill 技能](skills.md) | 否 |
| `SlashCommand` | 执行自定义[斜杠命令](slash-commands.md) | 是 |
| `StructuredOutput` | 返回符合 JSON Schema 的结构化输出 | 否 |
| `TaskCreate` | 创建新任务到任务列表 | 否 |
| `TaskGet` | 获取特定任务的完整详情 | 否 |
| `TaskList` | 列出所有任务及其当前状态 | 否 |
| `TaskOutput` | 获取后台任务或子代理的输出。参数：`task_id`（必需）、`block`（默认 true）、`timeout`（默认 60000ms）。REPL 中返回 `{ status, taskId, content }`；`running` 不是完成 | 否 |
| `TaskStop` | 按 ID 终止正在运行的后台任务 | 否 |
| `TaskUpdate` | 更新任务状态、依赖、详情或删除任务 | 否 |
| `TeamCreate` | 创建 [Agent 团队](agent-teams.md)以协调多个代理协作 | 否 |
| `TeamDelete` | 删除 Agent 团队及其任务目录 | 否 |
| `VideoGen` | 根据文本描述或输入图片生成视频，支持文生视频和图生视频 | 是 |
| `ToolSearch` | 搜索并加载延迟加载的工具，支持内置工具和 [MCP 工具](mcp.md#延迟加载-defer-loading)；可结合 [`Defer(...)`/`NoDefer(...)` 修饰符](tool-defer-overlay.md) 按需调整工具的延迟加载状态 | 否 |
| `WaitForMcpServers` | 等待指定的 MCP 服务器完成连接（默认等所有 pending 的服务器），最长 5 秒 | 否 |
| `WebFetch` | 获取指定 URL 的内容并进行 AI 分析 | 是 |
| `WebSearch` | 执行网络搜索 | 是 |
| `Workflow` | 启动 [Dynamic Workflow](workflows.md) 异步运行，立刻返回 runId 并在后台执行；通过 `TaskOutput` 拉取结果 | 是 |
| `Write` | 创建或覆盖文件 | 是 |

权限规则可通过 `/permissions` 命令或在[权限设置](settings.md#权限设置)中配置。另请参阅[工具特定的权限规则](iam.md#工具特定的权限规则)。

## 工具别名

部分工具拥有别名，可在权限规则中互换使用（仅适用于权限规则 allow/deny/ask 与 `disallowedTools`；hooks 的 matcher 与 `--tools` 白名单只按工具真实名匹配）：

| 工具 | 别名 |
| :--- | :--- |
| `TaskOutput` | `BashOutput` |
| `TaskStop` | `KillShell` |
| `PowerShell` | `pwsh`、`ps` |
| `Artifact` | `ShareLink`（更名前的旧名） |
| `ArtifactControl` | `ShareLinkUnpublish`（更名前的旧名） |

## 同一轮多个工具调用的执行顺序

模型可以在一次回复中同时发起多个工具调用。CodeBuddy Code 按以下规则调度：

* **只读调用可以并发**：相邻的只读调用会同时执行，例如 `Read`、`Glob`、`Grep`、`LSP`、`WebFetch`、`WebSearch`、`ToolSearch`、`TaskGet`、`TaskList`、`TaskOutput`、`Agent`，以及只读的 `Bash` / `PowerShell` 命令。同时执行的数量默认最多 10 个，超出的按顺序排队；可用环境变量 `CODEBUDDY_MAX_TOOL_USE_CONCURRENCY` 调整。
* **其他调用按模型给出的顺序依次执行**：`Write`、`Edit`、`TaskCreate`、会修改文件或运行程序的 Shell 命令、没有声明只读的 MCP 工具等，会等前面的调用全部完成后才开始，后面的调用也会等它完成。

因此，模型在同一轮里先用 `Write` 写文件、再用 `Bash` 运行它时，命令一定能看到写入后的文件。

**等待审批的调用同样会挡住后面的调用**：某个调用需要你确认时，排在它后面的调用（包括本来免审批的 `Read` 等）会一直等你处理完审批框才执行。例如同一轮里 `Bash` 运行脚本生成图片、`Read` 读取这张图片，`Read` 会在你批准并执行完 `Bash` 之后才读取。

* 批准后，后面的调用按顺序继续执行；如果其中还有需要确认的调用，会再弹出审批框。
* 拒绝后，后面的调用不再执行，界面上显示为 `Skipped (an earlier tool call was rejected)`，模型也会收到"未执行"的说明，不会把它当成空结果。

`Bash` 命令只有在明确只读时才会与其他调用并发，例如 `ls`、`cat`、`head`、`grep`、`rg`、`find`（不含 `-exec`、`-delete` 等动作）、`git status`、`git log`、`git diff`，以及由它们通过 `|`、`&&`、`;` 组合的命令。包含输出重定向（写到 `/dev/null` 除外）、命令替换、后台执行（`&` 或 `run_in_background`）、`cd`、环境变量前缀，或无法识别的命令，都按顺序执行。`PowerShell` 采用同样的思路，只有 `Get-*` 等只读 cmdlet 组成的命令才会并发。

MCP 工具是否并发取决于服务器是否在工具注解中声明了 `readOnlyHint: true`，详见 [MCP 集成](mcp.md#工具并发执行)。

## Bash 工具行为

Bash 工具在独立进程中执行每条命令，具有以下持久化特性：

* **工作目录**在命令间保持不变。设置 `CODEBUDDY_BASH_MAINTAIN_PROJECT_WORKING_DIR=1` 可在每次命令后重置到项目目录。
* **环境变量不会持久化**。一条命令中的 `export` 不会在下一条命令中生效。

在启动 CodeBuddy Code 前激活你的 virtualenv 或 conda 环境。要使环境变量在 Bash 命令间持久化，启动前设置 [`CODEBUDDY_ENV_FILE`](env-vars.md) 指向一个 shell 脚本，或使用 [SessionStart Hook](hooks.md) 动态填充。

### 沙箱模式

Bash 工具支持[沙箱隔离](bash-sandboxing.md)，可限制文件系统和网络访问。启用沙箱时，命令在受限环境中执行，防止未授权的系统访问。

通过 `dangerouslyDisableSandbox` 参数可逐条命令绕过沙箱（需要用户审批）。

### 后台执行

通过 `run_in_background` 参数可将命令在后台运行，使用 `TaskOutput` 工具读取输出。适用于长时间运行的构建、测试等场景。

### 命令失败时的显示

命令以非 0 退出码结束时，交互界面会在结果首行显示 `Exit code <N>`，并用错误颜色显示命令输出，即使输出被折叠也能看出失败。模型同样会收到退出码和 stderr，可以据此自行调整下一步。`PowerShell` 工具的失败显示方式相同。

## Read 工具行为

每次成功读取文本文件，结果里都会带一条模型可见的范围提示，不需要靠「返回行数是否等于 limit」去猜文件有多大：

```text
Read lines 201-400 of 1702 (69394 bytes).
```

- **完整读取**：给出 `Read lines <start>-<end> of <total>`；读完整个文件时说明是全文。
- **还有未读行**：以 `[Truncated: PARTIAL view — <文件>: showing lines <start>-<end> of <total> ...]` 开头，并直接给出下一页参数（`offset=<end+1> limit=<本次行数>`）。
- **单行超长**：超过 2000 字符的单行会被原地截断，提示会明确说明「这一行的剩余部分用 `offset`/`limit` 拿不到」，建议改用 `Grep` 或缩小读取范围。
- **超大文件**：沙箱之外、超过 5MB 的文件走流式读取，命中行数上限后不再扫完整个文件，因此无法统计总量，提示里会明确写 `(total unknown)`，而不是静默省略；沙箱内是整读后切窗口，总行数照常给出。
- **token 上限**：默认上限 20000 token，可用 `CODEBUDDY_CODE_FILE_READ_MAX_OUTPUT_TOKENS` 调整。整文件读取超限时会自动降级为第一页并附上 `PARTIAL view` 提示；显式指定了 `offset`/`limit` 仍超限时才会报错，错误里带本次区间、总行数和建议的 `limit`，照建议值重试即可成功。
- **`offset` 超出文件末尾**：所有读取路径行为一致——报错并给出总行数，不再返回空内容。
- **沙箱（REPL/PTC）与 ACP（IDE 侧 fs）**：部分读取时同样带上述提示；ACP 协议不返回文件总量，会标注 `(total unknown)`。
- **路径展示**：提示里的文件路径在工作目录内用相对路径，工作目录外用绝对路径——避免 `/tmp/x` 退化成 `../../../../../tmp/x` 的长 `../` 链，让模型判断错文件位置。

## PowerShell 工具行为

PowerShell 工具仅在 Windows 上可用，提供原生 PowerShell 命令执行能力。

### 与 Bash 工具的关系

* **有 Git Bash 时**：Bash 工具和 PowerShell 工具同时可用，模型根据场景选择合适的工具
* **无 Git Bash 时**：Bash 工具自动禁用，PowerShell 工具成为唯一的 shell 工具
* macOS/Linux 上 PowerShell 工具不可用

### 版本适配

PowerShell 工具自动检测 PowerShell 版本，优先使用 PowerShell 7+（pwsh），其次使用 Windows PowerShell 5.1。prompt 中的语法指导会根据版本差异自动调整（如 `&&` 操作符仅 7+ 支持）。

### 安全检查

PowerShell 工具内置安全检查器，覆盖代码注入、下载执行、提权操作、系统破坏等危险模式。危险命令（如 `Invoke-Expression`、`Add-Type`）会被阻止，系统修改类命令需要用户确认。

### 环境变量

| 环境变量 | 说明 |
|---------|------|
| `CODEBUDDY_POWERSHELL_PATH` | 显式指定 PowerShell 路径（优先于自动检测） |
| `CODEBUDDY_USE_POWERSHELL_TOOL` | 设为 `0` 禁用 PowerShell 工具 |

## 延迟加载工具

部分工具（如通过 [MCP 服务器](mcp.md)提供的工具，以及少数内置工具如 `PushNotification`、`ReportFindings`）采用延迟加载机制。这些工具不会在初始工具列表中出现，需要通过 `ToolSearch` 发现和激活。一旦激活，工具在会话剩余时间内保持可用。

## 另请参阅

* [身份和访问管理](iam.md)：权限系统、规则语法和工具特定规则
* [子代理](sub-agents.md)：为子代理配置工具访问权限
* [Hooks 钩子系统](hooks-guide.md)：在工具执行前后运行自定义命令
* [MCP 集成](mcp.md)：通过 MCP 服务器扩展可用工具
* [定时任务](scheduled-tasks.md)：使用 CronCreate 调度自动化任务
* [Agent 团队](agent-teams.md)：多代理协作的团队系统
