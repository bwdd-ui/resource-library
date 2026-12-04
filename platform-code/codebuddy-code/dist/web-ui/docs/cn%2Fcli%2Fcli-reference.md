# CLI 参考

> CodeBuddy Code 命令行工具完整参考手册，包含所有命令和参数说明。

启动排查可使用 `codebuddy --startup-prof-md`，在启动就绪后自动生成 Markdown 和 JSON 报告，当前会话无需退出。使用方法见[启动性能采集](./startup-profiling.md)。

## CLI 命令

| 命令                                | 说明                                     | 示例                                           |
| :---------------------------------- | :--------------------------------------- | :--------------------------------------------- |
| `codebuddy`                         | 启动交互式 REPL                          | `codebuddy`                                    |
| `codebuddy "查询"`                  | 带初始提示词启动 REPL                    | `codebuddy "解释这个项目"`                     |
| `codebuddy -p "查询"`               | 通过 SDK 查询后退出                      | `codebuddy -p "解释这个函数"`                  |
| `cat 文件 \| codebuddy -p "查询"`   | 处理管道内容                             | `cat logs.txt \| codebuddy -p "分析日志"`      |
| `codebuddy -c`                      | 继续最近的对话                           | `codebuddy -c`                                 |
| `codebuddy -c -p "查询"`            | 通过 SDK 继续对话                        | `codebuddy -c -p "检查类型错误"`               |
| `codebuddy -r "<session-id>" "查询"` | 通过 ID 恢复会话                         | `codebuddy -r "abc123" "完成这个 MR"`          |
| `codebuddy update`                  | 更新到最新版本                           | `codebuddy update`                             |
| `codebuddy mcp`                     | 配置 Model Context Protocol (MCP) 服务器 | 参见 [CodeBuddy Code MCP 文档](./mcp.md)      |
| `codebuddy project purge [path]`    | 清理项目本地状态（transcript、任务、日志、历史等） | `codebuddy project purge ~/work/repo --dry-run` |
| `codebuddy agents [--json]`         | 按来源分组列出全部已配置子代理            | `codebuddy agents --json`                      |
| `codebuddy daemon start`           | 启动 Daemon 守护进程                     | `codebuddy daemon start --port 8080`           |
| `codebuddy daemon stop`            | 停止 Daemon                              | `codebuddy daemon stop`                        |
| `codebuddy daemon status`          | 查看 Daemon 状态                         | `codebuddy daemon status`                      |
| `codebuddy daemon restart`         | 重启 Daemon                              | `codebuddy daemon restart`                     |
| `codebuddy daemon install`         | 注册为系统服务（登录自启）               | `codebuddy daemon install --port 8080`         |
| `codebuddy daemon uninstall`       | 移除系统服务注册                         | `codebuddy daemon uninstall`                   |
| `codebuddy auto-mode defaults`     | 打印 `auto` 模式的内置安全策略           | `codebuddy auto-mode defaults`                 |
| `codebuddy auto-mode config`       | 打印当前生效的策略来源与附加策略         | `codebuddy auto-mode config`                   |
| `codebuddy ps`                     | 列出所有活跃 Worker 进程                 | `codebuddy ps`                                 |
| `codebuddy logs <pid\|name>`       | 查看 Worker 日志                         | `codebuddy logs feature-x`                     |
| `codebuddy attach <pid\|name>`     | 附加到后台 Worker                        | `codebuddy attach feature-x`                   |
| `codebuddy kill <pid\|name>`       | 终止 Worker 进程                         | `codebuddy kill feature-x`                     |

## 清理项目本地数据

`codebuddy project purge [path]` 用于删除 CodeBuddy 为项目保存在本机的运行时状态。省略 `[path]` 时，交互式终端会先弹出项目选择器；传 `--all` 则清理所有项目的本地状态。

### 常用选项

| 选项 | 说明 |
| :--- | :--- |
| `[path]` | 指定要清理的项目路径；省略时在交互式终端中选择项目 |
| `--dry-run` | 只预览 purge plan，不执行删除 |
| `-y`, `--yes` | 跳过最终确认，直接执行删除 |
| `-i`, `--interactive` | 按清理类别逐项确认是否删除 |
| `--all` | 清理所有项目的本地状态 |
| `-h`, `--help` | 打印命令用法 |

> **约束**：`-i/--interactive` 与 `--all` 不能同时使用。交互时最多按 Project state、Prompt history、Project configuration、Project trust 四个逻辑类别确认；每个类别内部仍逐个安全删除底层 target。项目选择器和逐项确认仅在完整交互式 CLI 中可用；headless 环境请显式传入 `[path]` 或 `--all`。非 TTY 环境执行实际删除时还需配合 `--yes`，也可先用 `--dry-run` 预览。

### 单项目模式会清理什么

- 已验证归属到该项目的 transcript、子代理 transcript 关联产物、任务列表、debug 日志、文件编辑历史和 file rollback sidecar
- `~/.codebuddy/history.jsonl` 中属于该项目的输入历史行
- `~/.codebuddy.json` 中该项目的 `projects[<path>]` 配置
- `~/.codebuddy/settings.json` 中匹配该项目的 `trustedDirectories` 规则

> **安全边界**：为避免误删，单项目模式只清理能可靠验证归属的数据。仅凭压缩路径推断出的旧格式项目记忆目录、未验证项目目录，以及与 `memory`、`sessions`、`storage.json` 项目级状态重名的异常 session 都会保守跳过并告警。

### `--all` 会额外清理什么

- `~/.codebuddy/projects/` 下的全部项目状态
- 全部 session 任务列表、文件编辑历史、debug 日志与 `history.jsonl`
- `~/.codebuddy.json` 中全部项目级配置项
- `~/.codebuddy/settings.json` 中全部项目 trust rules
- 旧格式项目记忆目录（保留 `~/.codebuddy/memories/global/`）

### 示例

```bash
# 预览当前项目将删除哪些内容
codebuddy project purge --dry-run

# 清理指定项目，并跳过最终确认
codebuddy project purge ~/work/repo --yes

# 按清理类别逐项确认指定项目的 purge plan
codebuddy project purge ~/work/repo --interactive

# 预览所有项目的本地状态清理范围
codebuddy project purge --all --dry-run
```

> `project purge` 只清理本地 CodeBuddy 状态，不会修改你的项目源码仓库，也不会删除全局 MCP 服务器配置或 `~/.codebuddy/memories/global/` 中的全局记忆。

## CLI 参数

自定义 CodeBuddy Code 行为的命令行参数：

| 参数                             | 说明                                                                                                                              | 示例                                                                                               |
| :------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------- |
| `--add-dir`                      | 添加额外的工作目录供 CodeBuddy 访问（验证每个路径是否存在）                                                                         | `codebuddy --add-dir ../apps ../lib`                                                               |
| `--agent`                        | 本进程新会话的主 Agent（TUI / `--serve` Web / ACP）。内置：`cli`、`ptc`、`minimal`、`create`，或自定义 agent 名。`multitask` **不是**站立 mode，只开 overlay（工具面走协调器，picker 身份仍是当前 mode）。**极简站立不能开 overlay**。压过 `codebuddy.mainAgent.lastUsed`，**不写入** `codebuddy.mainAgent.default` 或 settings `agent`。交互 TUI 在没有任何选择记录时默认 PTC，想使用标准模式请显式 `cli`。TUI 运行中用 [`/agent-mode`](./slash-commands.md) 切换（仅空白会话）。`multitask` **只允许交互 TUI**（stdout+stdin 都是 TTY）；与 `-p` / stream-json / `--acp` / `--serve` / 管道 stdin 互斥，进程非 0。ACP 宿主改走 [`session/set_config_option`](./acp.md#multitask-协调器)（`configId=multitask`）。对照表见 [Web UI](./web-ui.md#serve-启动-模式与权限) | `codebuddy --agent multitask`                                                                      |
| `--multitask`                    | 归一成 `--agent multitask` 后再开 overlay、再走同一套入口守卫。不改当前 mode。极简站立不盖 overlay。显式 `--multitask` 优先于其它 `--agent`。交互 TUI only | `codebuddy --multitask`                                                                            |
| `--agents`                       | 通过 JSON 动态定义自定义[子代理](./sub-agents.md)（格式见下文）                                                                     | `codebuddy --agents '{"reviewer":{"description":"审查代码","prompt":"你是代码审查员"}}'`            |
| `--allowedTools`                 | 除了[settings.json 文件](./settings.md)外,无需提示用户即可允许的工具列表                                                          | `"Bash(git log:*)" "Bash(git diff:*)" "Read"`                                                      |
| `--disallowedTools`              | 除了[settings.json 文件](./settings.md)外,应禁止使用的工具列表                                                                    | `"Bash(git log:*)" "Bash(git diff:*)" "Edit"`                                                      |
| `--tools`                        | 限制可用的内置工具集（白名单）。空字符串 `""` 禁用所有内置工具，`"default"` 使用全部工具，或指定逗号分隔的工具名。支持 `Defer(X)` / `NoDefer(X)` 修饰符按需调整工具的延迟加载状态，详见 [工具延迟加载覆盖](tool-defer-overlay.md) | `codebuddy --tools "Bash,Read,Defer(Glob)"`                                                        |
| `--mcp-config <fileOrString>`    | 从 JSON 文件或 JSON 字符串加载 MCP 服务器配置                                                                                     | `codebuddy --mcp-config ./mcp.json`                                                                 |
| `--strict-mcp-config`            | 仅使用 `--mcp-config` 或 SDK 显式注入的 MCP，忽略 Plugin MCP 以及用户、项目和本地配置。显式 `--agents` / SDK Agent 仅保留内联 MCP 对象，名称字符串引用仍忽略；未传入时继续加载全部常规来源 | `codebuddy --serve --strict-mcp-config`                                                             |
| `--no-session-persistence`       | 仅在内存中保留会话上下文，不创建或更新本地 transcript；仍可以只读加载已有会话，不影响 stream-json 模式下已启用的 `--replay-user-messages` 用户消息回显                                      | `codebuddy --serve --no-session-persistence`                                                       |
| `--print`, `-p`                  | 打印响应后退出,不进入交互模式                             | `codebuddy -p "查询"`                                                                              |
| `--settings`                     | 从 JSON 文件或 JSON 字符串加载额外的设置配置                                                                                       | `codebuddy --settings '{"model":"gpt-5"}' "查询"`                                                  |
| `--setting-sources`              | 指定要加载的设置源,逗号分隔（可选值: `user`, `project`, `local`）。默认: `user,project,local`                                      | `codebuddy --setting-sources project,local "查询"`                                                 |
| `--system-prompt`                | 用自定义文本替换整个系统提示词（在交互和打印模式下都可用）                                                                          | `codebuddy --system-prompt "你是 Python 专家"`                                                     |
| `--system-prompt-file`           | 从文件加载系统提示词,替换默认提示词(仅打印模式)                                                                                   | `codebuddy -p --system-prompt-file ./custom-prompt.txt "查询"`                                     |
| `--append-system-prompt`         | 在默认系统提示词末尾追加自定义文本（在交互和打印模式下都可用）                                                                      | `codebuddy --append-system-prompt "始终使用 TypeScript"`                                           |
| `--output-format`                | 指定打印模式的输出格式(选项: `text`, `json`, `stream-json`)                                                                       | `codebuddy -p "查询" --output-format json`                                                         |
| `--input-format`                 | 指定打印模式的输入格式(选项: `text`, `stream-json`)                                                                               | `codebuddy -p --output-format json --input-format stream-json`                                     |
| `--json-schema`                  | 使用 JSON Schema 验证结构化输出。示例: `'{"type":"object","properties":{"name":{"type":"string"}},"required":["name"]}'`                                                                                   | `codebuddy -p --output-format json --json-schema '{"type":"object","properties":{...}}' "查询"`    |
| `--include-partial-messages`     | 在输出中包含部分流式事件（需要 `--print` 和 `--output-format=stream-json`)                                                         | `codebuddy -p --output-format stream-json --include-partial-messages "查询"`                       |
| `--verbose`                      | 启用详细日志记录,显示完整的轮次输出(在打印和交互模式下都有助于调试)                                                               | `codebuddy --verbose`                                                                              |
| `--brief`                        | 启用 `SendUserMessage` 工具，让 Agent 通过该工具向用户发送消息（也可用环境变量 `CODEBUDDY_BRIEF` 激活）；未开启时该工具不可见         | `codebuddy --brief "帮我实现登录页面"`                                                             |
| `--max-turns`                    | 限制非交互模式下的代理轮次数                                                                                                      | `codebuddy -p --max-turns 3 "查询"`                                                                |
| `--model`                        | 使用别名设置当前会话的模型，如最新模型的别名（`sonnet` 或 `opus`）或模型全名                                                         | `codebuddy --model gpt-5`                                                                          |
| `--autocompact`                  | 设置自动压缩窗口大小：`auto` 跟随模型窗口，或 token 数（如 `400000`、`400k`、`1m`，clamp 到 100k-1M）                                 | `codebuddy --autocompact 400k`                                                                     |
| `--text-to-image-model`          | 设置文生图功能使用的模型 ID                                                                                                           | `codebuddy --text-to-image-model your-image-model`                                                 |
| `--image-to-image-model`         | 设置图生图功能使用的模型 ID                                                                                                           | `codebuddy --image-to-image-model your-edit-model`                                                 |
| `--permission-mode`              | 本进程新会话的默认[权限模式](./permission-modes.md)。help 6 个：`default`、`acceptEdits`、`auto`、`dontAsk`、`plan`、`bypassPermissions`；运行时还认 `fullAccess`。`--serve` Web 新对话盖章此值；**不把未改过的启动值写入** `permissions.defaultMode`。`minimal` 不要配 `plan`。对照表见 [Web UI](./web-ui.md#serve-启动-模式与权限) | `codebuddy --serve --permission-mode bypassPermissions`                                            |
| `--subagent-permission-mode`     | 设置 subagent/团队成员的默认权限模式，覆盖从主 session 继承的模式。支持 `acceptEdits`、`default`、`plan`、`auto`、`dontAsk`、`bypassPermissions` | `codebuddy --subagent-permission-mode dontAsk`                                           |
| `--permission-prompt-tool`       | 指定在非交互模式下处理权限提示的 MCP 工具                                                                                         | `codebuddy -p --permission-prompt-tool mcp_auth_tool "查询"`                                       |
| `--resume`                       | 通过 ID 恢复特定会话,或在交互模式下选择                                                                                           | `codebuddy --resume abc123 "查询"`                                                                 |
| `--continue`                     | 加载当前目录中最近的对话                                                                                                          | `codebuddy --continue`                                                                             |
| `-y` / `--dangerously-skip-permissions` | 跳过大部分权限提示（谨慎使用）。**不是**真正的 full pass：交互态下 HIGH/CRITICAL 命令仍可能要求确认。隔离沙箱中配合进程环境变量 `CODEBUDDY_IS_SANDBOX=1` 才跳过这些确认。全权限放行属于高危模式，故意做成环境变量而不是 CLI 参数。详见[沙箱 full pass（高危）](./env-vars.md#沙箱-full-pass-高危) | `codebuddy -y` 或 `export CODEBUDDY_IS_SANDBOX=1 && codebuddy -y`                                   |
| `--ide`                          | 启动时自动连接到 IDE（如果恰好有一个有效的 IDE 可用且打开了当前工作目录）                                                          | `codebuddy --ide`                                                                                  |
| `--sandbox`                      | 在沙箱中运行 CodeBuddy（详见下方[沙箱模式](#沙箱模式-beta))                                                                        | `codebuddy --sandbox "分析项目"`                                                                   |
| `--debug`                        | 启用调试模式,支持可选的类别过滤                                                                                                   | `codebuddy --debug`                                                                                |
| `--worktree [name]`              | 在独立的 git worktree 中运行（详见 [Worktree 文档](./worktree.md)）                                                               | `codebuddy --worktree` 或 `codebuddy --worktree my-feature`                                        |
| `--tmux`                         | 在 tmux 会话中运行（与 `--worktree` 配合使用）                                                                                     | `codebuddy --worktree --tmux`                                                                      |
| `--plugin-dir <dirs...>`         | 从本地目录加载插件（用于开发/测试），可指定多个路径。详见 [插件文档](plugins.md)                                                     | `codebuddy --plugin-dir ./my-plugin ../other-plugin`                                               |
| `--bg`                           | 后台运行会话（Windows 下仍随所属 CLI 退出），日志输出到 `~/.codebuddy/logs/`。详见 [Daemon 文档](daemon.md)                                      | `codebuddy --bg "实现登录页面"`                                                                    |
| `--name <name>`                  | 后台会话名称（与 `--bg` 配合使用，便于通过 `ps`/`logs`/`kill` 查找）                                                               | `codebuddy --bg --name feature-x "实现功能"`                                                       |
| `--serve`                        | 启动 HTTP 服务（Web UI、REST API、ACP）。未叠加 `--acp` 时 ACP 走 `/api/v1/acp`，不会在进程 stdout 输出 `session/update` JSON-RPC | `codebuddy --serve --port 8080`                                                                    |
| `--port <number>`                | HTTP 监听端口（仅 `--serve`）。默认自动分配                                                                                         | `codebuddy --serve --port 7890`                                                                    |
| `--host <string>`                | HTTP 绑定地址（仅 `--serve`）。默认 `127.0.0.1`；非回环会强制鉴权，除非显式 `--auth none`                                            | `codebuddy --serve --host 0.0.0.0`                                                                 |
| `--auth <mode>`                  | `--serve` 鉴权：`password`（默认）或 `none`。环境变量 `CODEBUDDY_GATEWAY_AUTH` 优先。`--auth none` 可覆盖非回环的 forceAuth          | `codebuddy --serve --auth none`                                                                    |
| `--base-path <path>`             | `--serve` Web UI 的公共 path 前缀（如 `/cnb-5gg-1k09dqp5v-001`）。反向代理把实例挂在子路径时使用。也可用 `CODEBUDDY_GATEWAY_BASE_PATH`。非法值启动时报错；未设置或 `/` 表示挂在站点根 | `codebuddy --serve --base-path /cnb-5gg-1k09dqp5v-001`                                             |
| `--open`                         | `--serve` 启动后打开浏览器                                                                                                          | `codebuddy --serve --open`                                                                         |
| `--acp`                          | 以 ACP 服务端启动（默认 stdio NDJSON）。不要与「仅 `--serve`」混淆：后者给 Web UI 用 HTTP ACP                                        | `codebuddy --acp`                                                                                  |
| `--acp-transport`                | 仅在同时传了 `--acp` 时生效：`stdio`（默认）或 `streamable-http`。未传 `--acp` 时 commander 缺省 `stdio` **不会**覆盖 `--serve` 的 HTTP transport | `codebuddy --acp --acp-transport streamable-http`                                                  |
| `--a2a`                          | 通过 stdio 接收 A2A JSON-RPC 请求，支持 `SendMessage`，并通过进程内 TaskStore 支持 `GetTask`、`ListTasks` 和 `CancelTask`。其他方法由 A2A SDK 按服务端能力处理，未提供对应能力时返回协议错误。单独使用时 A2A 独占 stdio；与 `--input-format stream-json` 组合时，两种协议按行分流并复用同一会话。不能与 `--acp` 组合 | `codebuddy -p --a2a --input-format stream-json --output-format stream-json`                         |
| `--prewarm`                      | 以预热待命模式启动：先完成启动初始化后挂起，等待外部通过 IPC 唤醒（唤醒时才绑定工作目录）。用于消除会话拉起时的冷启动等待。默认关闭。 | `codebuddy --prewarm --prewarm-id pool1`                                                           |
| `--prewarm-id <id>`              | 预热 IPC 端点标识（默认取进程 PID），用于构造本地 socket/管道地址。配合 `cbc-prewarm` 管理命令使用。                                | `codebuddy --prewarm --prewarm-id pool1`                                                           |

> **重要提示**：在使用 `-p/--print` 进行非交互式执行时，涉及文件读写、命令执行、网络请求等操作必须有一个明确的权限策略：最常见的是 `-y` / `--dangerously-skip-permissions`，也可以使用 `--permission-mode auto`、`--permission-mode dontAsk`、预先配置的 `permissions.allow` 规则，或专门的权限提示 MCP 工具。否则需要人工确认的操作会被阻止。仅 `-y` 时 HIGH/CRITICAL 危险命令仍可能要求确认。
>
> **⚠️ 风险声明**：`CODEBUDDY_IS_SANDBOX=1` + `-y` 会跳过危险命令确认，仅限隔离无外网沙箱。该变量只认进程环境，不会从 `settings.json` 的 `env` 注入。不要在本机或能访问生产密钥的环境使用。

<Tip>
  `--output-format json` 参数特别适用于脚本和自动化，允许您以编程方式解析 CodeBuddy 的响应。
</Tip>

### Agents 参数格式

`--agents` 参数接受定义一个或多个自定义子代理的 JSON 对象。每个子代理需要一个唯一的名称（作为键）和一个包含以下字段的定义对象：

| 字段              | 必需 | 说明                                                                           |
| :---------------- | :--- | :----------------------------------------------------------------------------- |
| `description`     | 是   | 何时应调用子代理的自然语言描述                                                 |
| `prompt`          | 是   | 指导子代理行为的系统提示词                                                     |
| `tools`           | 否   | 子代理可以使用的特定工具数组（如 `["Read", "Edit", "Bash"]`)。省略则继承所有工具 |
| `disallowedTools` | 否   | 子代理禁止使用的工具数组（黑名单），与 session 级 `--disallowedTools` 取并集生效 |
| `model`           | 否   | 模型 ID、名称或别名、场景变体 `lite` / `reasoning`，或 `inherit` / `default`。省略或设为 `inherit` / `default` 时，继续通过正常的子代理解析链选择模型 |
| `effort`          | 否   | 推理强度：`minimal` / `low` / `medium` / `high` / `xhigh` / `max`。省略则继承会话强度 |
| `maxTurns`        | 否   | 子代理最大执行轮次（正整数）。优先级：env `CODEBUDDY_CODE_SUBAGENT_MAX_TURNS` > Agent 工具 `max_turns` 入参 > 本字段 |
| `background`      | 否   | 设为 `true` 时该子代理总是后台运行（等同 `run_in_background: true`）          |
| `initialPrompt`   | 否   | 该 agent 作为主会话 agent（`--agent` 或 settings `agent`）运行时，自动作为首条用户消息的前缀 |
| `memory`          | 否   | 持久记忆作用域：`user` / `project` / `local`，详见[子代理文档](./sub-agents.md) |

示例：

```bash
codebuddy --agents '{
  "code-reviewer": {
    "description": "专业代码审查员。代码更改后主动使用。",
    "prompt": "你是高级代码审查员。专注于代码质量、安全性和最佳实践。",
    "tools": ["Read", "Grep", "Glob", "Bash"],
    "model": "lite"
  },
  "debugger": {
    "description": "错误和测试失败的调试专家。",
    "prompt": "你是专业调试人员。分析错误，识别根本原因并提供修复方案。"
  }
}'
```

有关创建和使用子代理的更多详细信息，请参见[子代理文档](./sub-agents.md)。

### 系统提示词参数

CodeBuddy Code 提供三个自定义系统提示词的参数，每个参数用途不同：

| 参数                     | 行为                   | 模式            | 使用场景                                       |
| :----------------------- | :--------------------- | :-------------- | :--------------------------------------------- |
| `--system-prompt`        | **替换**整个默认提示词 | 交互 + 打印模式 | 完全控制 CodeBuddy 的行为和指令                |
| `--system-prompt-file`   | 用文件内容**替换**     | 仅打印模式      | 从文件加载提示词以确保可重现性和版本控制       |
| `--append-system-prompt` | **追加**到默认提示词   | 交互 + 打印模式 | 添加特定指令同时保留默认 CodeBuddy Code 行为   |

**何时使用：**

* **`--system-prompt`**：当您需要完全控制 CodeBuddy 的系统提示词时使用。这会移除所有默认 CodeBuddy Code 指令，给您一个空白画布。
  ```bash
  codebuddy --system-prompt "你是只编写带类型注解代码的 Python 专家"
  ```

* **`--system-prompt-file`**：当您想从文件加载自定义提示词时使用，适用于团队一致性或版本控制的提示词模板。
  ```bash
  codebuddy -p --system-prompt-file ./prompts/code-review.txt "审查这个 MR"
  ```

* **`--append-system-prompt`**：当您想添加特定指令同时保留 CodeBuddy Code 的默认功能时使用。这是大多数用例的最安全选项。
  ```bash
  codebuddy --append-system-prompt "始终使用 TypeScript 并包含 JSDoc 注释"
  ```

<Note>
  `--system-prompt` 和 `--system-prompt-file` 互斥。不能同时使用这两个参数。
</Note>

<Tip>
  对于大多数用例，建议使用 `--append-system-prompt`,因为它在添加自定义需求的同时保留了 CodeBuddy Code 的内置功能。仅当需要完全控制系统提示词时才使用 `--system-prompt` 或 `--system-prompt-file`。
</Tip>

## 沙箱模式 （Beta)

> **Beta 功能**: Sandbox 功能目前处于 Beta 阶段。
> 
> **详细文档**：查看 [Bash 沙箱](./bash-sandboxing.md) 获取沙箱隔离功能说明。

### 沙箱参数

```bash
--sandbox [url]                       在沙箱中运行 CodeBuddy:
                                      - 不带参数或 "container"：使用容器 （Docker/Podman)
                                      - 提供完整的 E2B API URL：使用云端沙箱
--sandbox-upload-dir                  上传当前工作目录到沙箱 （仅 E2B)
--sandbox-new                         强制创建新沙箱 （忽略缓存的沙箱）
--sandbox-id <id>                     连接到指定的沙箱 ID 或别名
--sandbox-kill                        退出时终止沙箱 （默认： 保持运行以便复用）
--teleport <value>                    Teleport 模式： 连接到远程创建的沙箱
```

### 沙箱使用示例

```bash
# 容器沙箱 （Docker/Podman，自动挂载当前目录）
codebuddy --sandbox "分析这个项目"

# E2B 云端沙箱 （自动复用）
codebuddy --sandbox https://api.e2b.dev "创建 Python web 应用"

# 强制创建新沙箱
codebuddy --sandbox --sandbox-new "从头开始"

# 连接到指定沙箱
codebuddy --sandbox --sandbox-id sb_abc123 "继续工作"

# 退出时清理沙箱
codebuddy --sandbox --sandbox-kill "临时测试"

# Teleport 模式 - 连接到远程创建的沙箱
codebuddy --teleport session_abc123XYZ4567890 "连接到远程沙箱"
```

### 沙箱环境变量

```bash
E2B_API_KEY                          E2B API 密钥 （E2B 沙箱必需）
E2B_TEMPLATE                         E2B 模板 ID （默认： base)
CODEBUDDY_SANDBOX_IMAGE              自定义 Docker 镜像 （容器沙箱）
```

## 下一步

掌握 CLI 命令后，您可以：

- **[学习交互模式](./interactive-mode.md)** - 掌握键盘快捷键和技巧
- **[探索斜杠命令](./slash-commands.md)** - 了解内置命令
- **[Skills 技能系统](./skills.md)** - 扩展 AI 专业能力
- **[学习 MCP 集成](./mcp.md)** - 扩展工具能力

---

*精确的命令行操作是高效开发的基础*
