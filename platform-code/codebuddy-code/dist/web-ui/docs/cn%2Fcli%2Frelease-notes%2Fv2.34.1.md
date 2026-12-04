# CodeBuddy Code v2.34.1 发布

## 🔧 改进优化

- **Memory 加载日志**：增强了 Memory 规则加载时的日志输出，显示详细的加载信息便于调试
- **Shell 检测**：优化 shell 类型检测逻辑，支持通过 `CODEBUDDY_CODE_SHELL` 环境变量覆盖默认 shell
- **PTY 兼容性**：改进 Linux 系统上的 PTY 加载逻辑，自动检测 GLIBC 版本和 musl 系统，避免在不兼容环境上加载失败
