/**
 * Host detection — identifies which host launched the agent-cli process.
 *
 * WorkBuddy Desktop injects CODEBUDDY_HOST='workbuddy-desktop' via its
 * sidecar-manager.ts buildCliEnv() function. Other hosts (plain CLI,
 * VSCode ACP, Web UI serve mode) do not set this env var.
 *
 * Use this to gate host-specific behavior such as telemetry events that
 * only make sense for a specific host.
 */
/**
 * Known host identifiers.
 *
 * - `workbuddy-desktop`: launched by WorkBuddy Desktop sidecar-manager
 * - `vscode-acp`: ACP mode (usually IDE integrations like VSCode)
 * - `web-ui`: --serve mode serving the Web UI
 * - `cli`: plain terminal usage (default when nothing else matches)
 */
export type HostName = 'workbuddy-desktop' | 'vscode-acp' | 'web-ui' | 'cli';
/**
 * Get the current host name from the active process state.
 *
 * Prewarm rewrites `process.argv` and merges session env during activation, so
 * this value must not be cached while the process is still in standby.
 */
export declare function getHostName(): HostName;
/**
 * Convenience helper: true when running inside WorkBuddy Desktop.
 */
export declare function isWorkBuddyDesktop(): boolean;
/**
 * Compatibility no-op for tests that used to reset the host cache.
 */
export declare function __resetHostDetectionCache(): void;
/**
 * `--serve` 进程把 `CODEBUDDY_HOST=web-ui` 钉进 env，让只继承 env 的 REPL worker /
 * 辅助子进程也识别为 Web UI。已有显式宿主（含 WorkBuddy 的 `workbuddy-desktop`）不覆盖；
 * 非 `--serve` 进程（plain CLI / TUI / --acp / WorkBuddy sidecar）完全不动。
 */
export declare function pinServeHostLabel(argv?: readonly string[], env?: NodeJS.ProcessEnv): void;
/**
 * 本进程钉上的宿主标签（仍在 env 里且未被改写时）；用户命令子进程据此摘掉它，
 * 使嵌套 `codebuddy` 与 main 一样按自身 argv 判宿主，而外部显式注入的值原样透传。
 */
export declare function pinnedServeHostLabel(env?: NodeJS.ProcessEnv): string | undefined;
/** @internal 测试用。 */
export declare function __resetServeHostLabelPinForTests(): void;
