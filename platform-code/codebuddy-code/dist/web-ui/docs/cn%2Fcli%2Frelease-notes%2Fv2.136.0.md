# 🚀 CodeBuddy Code v2.136.0 发布

## 📦 版本信息

| 组件 | 版本 |
|------|------|
| CodeBuddy Code CLI | v2.136.0 |
| Agent SDK JS | v0.3.242 |
| Agent SDK Python | v0.3.241 |

## ✨ 新功能

### 自动压缩窗口配置

新增 `autoCompactWindow` 设置项，可自定义自动压缩计算的上下文窗口基准值，默认跟随模型窗口。提供三种配置入口：

- `settings.json` 中的 `autoCompactWindow` 字段，支持环境变量 `CODEBUDDY_AUTO_COMPACT_WINDOW` 覆盖
- 启动参数 `--autocompact`，接受 `auto` 或具体 token 数（如 `400k`、`1m`）
- 会话中的 `/autocompact` 斜杠命令，随时调整并即时生效

## 🔧 改进优化

- **启动内存优化**：命令解析器改用纯 TypeScript 实现，不再加载 WASM 运行时，一次性对话启动更轻、解析更快。

## 🐛 问题修复

- **子进程清理**：修复 LSP / ripgrep 子进程在特定退出路径下残留为孤儿进程的问题；修复 Windows 下 `Ctrl+Break` 不触发子进程清理的问题。
- **消息展示**：修复工具调用场景下最终回复可能被误判为重复消息而不显示的问题。
- **MCP 稳定性**：修复 MCP Server 动态连接时可能被重复枚举导致工具调用失败的问题。
- **流式输出**：修复部分兼容模型下流式工具调用参数拼接不合法的问题。
- **Windows 文件补全**：修复 Windows 上 git 仓库内 `@` 文件补全无候选的问题。
