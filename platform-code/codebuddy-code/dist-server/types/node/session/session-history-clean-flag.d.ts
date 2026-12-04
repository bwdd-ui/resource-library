export declare const ENV_KEY_CODEBUDDY_SESSION_HISTORY_CLEANUP = "CODEBUDDY_SESSION_HISTORY_CLEANUP";
/**
 * 进程内的「缺省开启」标记，由交互式入口（`bin/codebuddy`、`bun/entry.js`）在加载 bundle 前写到
 * `globalThis`。它只存在于本进程内存里：不进 `process.env`，因此不会被 Bash / hook / MCP /
 * 插件拉起的嵌套 `codebuddy`（`-p`、SDK、自装旧版）继承——它们各自的启动方式没有声明过，
 * 就保持关闭。入口是纯 JS，没法 import 本模块，所以用 `Symbol.for` 在两边对上。
 */
export declare const SESSION_HISTORY_CLEANUP_DEFAULT_ON_SYMBOL: unique symbol;
export declare function isSessionHistoryCleanupDefaultOn(): boolean;
/**
 * Session history cleanup is opt-in. Precedence:
 * 1. explicit env value — `1` / `true` enables, any other non-empty value disables, so a host
 *    (WorkBuddy pins `0`) or the user always wins;
 * 2. the in-process default set by an interactive entry (TUI / `--serve` Web UI / daemon);
 * 3. otherwise disabled, so a host that forgets the env never loses transcripts (issue #145446).
 */
export declare function isSessionHistoryCleanupEnabled(envValue?: string | undefined, defaultOn?: boolean): boolean;
