/**
 * RemoteHostContext / ComputerProvider / RemoteHostAutomation 三个工具共用的
 * 唯一表面判据。
 *
 * 隔离边界（三层，各管一件事）：
 * 1. 进程边界：目标 daemon 进程（serve launcher 注入的
 *    CODEBUDDY_REMOTE_TARGET_HOST_ID，可信）只放行读自身路由的视图；
 *    生命周期自动化（连接/切换/断开）只属于持有 HostStore 的控制器进程。
 * 2. 会话边界：普通 ACP（CLI/IDE）一票否决；Web UI 入口会话（webUiAcp）放行；
 *    子代理 / 团队 / 生成器一律否决（isAgentHomeSubSession）。
 * 3. 宿主兜底：本进程 argv/env 推导出的宿主（serve = web-ui、Desktop daemon）。
 *    REPL 沙箱 worker 的 argv 里没有 --serve，靠 serve 组合根钉进环境、worker
 *    继承（WorkBuddy Desktop 注入 workbuddy-desktop 同款机制）。
 *
 * 执行面（execute）必须复用同一判据做硬拒绝——目录 / ToolSearch / 执行三层
 * 同源，禁止各写一版。
 */
export type RemoteToolSurface = 'target-daemon' | 'controller' | 'closed';
export declare function isCodeBuddyDesktopDaemon(): boolean;
/**
 * 进程级前置判据：本进程是否可能承载这三个工具（目标 daemon、CodeBuddy Desktop
 * daemon、Web UI `--serve`）。plain CLI / TUI、`--acp`（IDE）与 WorkBuddy 恒为 false——
 * agent 注入与 REPL 目录据此整段跳过，这些宿主的工具快照与 main 一致。
 */
export declare function isRemoteHostCapableProcess(): boolean;
/**
 * 解析当前调用所处的远程工具表面。
 *
 * 普通 ACP（CLI/IDE）是正向否决；没有宿主信号的进程（cli / workbuddy-desktop /
 * vscode-acp）一律关闭（fail-closed），执行面仍以 live 会话严格复核。
 */
export declare function resolveRemoteToolSurface(args?: unknown): RemoteToolSurface;
/** 三个工具共用的可见性/执行判据。 */
export declare function isRemoteHostToolSurface(args?: unknown): boolean;
/**
 * 生命周期自动化（RemoteHostAutomation）的表面：只属于持有 HostStore 的
 * 控制器进程；target daemon 的 HostStore 命名空间里只有本机记录，绝不允许
 * 在它那里执行主机生命周期动作。
 */
export declare function isRemoteHostControllerEntry(args?: unknown): boolean;
