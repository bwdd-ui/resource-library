/**
 * respawn / crash 续跑共用的 argv 处理。
 *
 * 单独成文件、不依赖 subprocess 等重模块：轻量 broker 入口（job-broker-entry）
 * 也要用它构造 `--resume` 参数，不能为此把 agent-view-actions 整条依赖拖进去。
 */
/** respawn 时必须丢掉的 flag —— 重放它们会让子进程再 fork 一层；
 * `--fork-session` 是旧版 fork job 记录的残留，重放会让重启的副本
 * 又 fork 出一个新 session id，彻底脱离自己的 transcript */
export declare const RESPAWN_DROP_FLAGS: Set<string>;
/**
 * 重拉 worker 时可回放的 flag：去掉位置参数、会话选择 flag（连同值）和 {@link RESPAWN_DROP_FLAGS}，
 * 保留模型 / 权限 / agent 等。所有「`--resume <state.sessionId>` + 回放 respawnArgs」的路径都必须走这里：
 * respawnArgs 里留着建 job 时的 `--session-id <最初会话>`，与 `--resume` 同传时 worker 会挂到最初会话上，
 * 会话 /resume 切换过的 job 收件箱就永远对不上 state.sessionId。
 */
export declare function stripSessionSelectionFlags(argv: readonly string[]): string[];
/** 去掉位置参数，只留 `--flag` 与它们的值 */
export declare function stripPositionalArgs(args: readonly string[]): string[];
