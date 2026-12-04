/** 团队成员真实角色与工具策略分别传播；模式名不能覆盖成员预设。 */
import { type Session } from '../../vendor/cbc-core/node/index.js';
import { type ToolMode } from '../agent/tool-mode';
/**
 * 本进程 CLI 快照里的 `--agent`（与 session-middleware 的 `parseOpts().opts.agent` 同源）。
 * 没装 CliRuntimeOptions（headless / 单测）时返回 undefined。
 */
export declare function processAgentNameFromRuntimeOptions(): string | undefined;
/**
 * leader 会话当前**生效**的权限档（`permissionModeSubject` 是唯一事实源）。
 *
 * 内进程 teammate 靠 `{...mainSession.options}` 天然继承到同一档；进程型 teammate 没有这条
 * 继承，spawn 时必须显式带上，否则落默认档（#127405 · P0/R6：需要审批的工具会挂起）。
 *
 * **继承边界**：进程型 teammate 与 in-process teammate 一样继承 leader 当前生效的
 * CLI 权限档，包括 `bypassPermissions` / `dontAsk` / `fullAccess`。用户以 `-y` 进入时
 * leader 的生效档是 bypass；丢掉该档会使 teammate 落回默认档并反复请求审批。
 * 显式 `config.permissionMode` 仍优先于继承值。
 * 排除 `plan`：plan 是"先出方案不动手"的用户态，把 teammate 钉进去会让它无法执行任务；
 * 内进程路径对 plan 有单独处理（Agent tool 的 mode 参数 + plan 锁键），不在这里替它决定。
 */
export declare function leaderPermissionModeForTeammate(mainSession: Pick<Session, 'permissionModeSubject'> | undefined): string | undefined;
/** 只传播已确认存在的真实角色；退休模式别名留给独立工具策略通道。 */
export declare function resolveTeammateStandingAgent(mainSession: Pick<Session, 'meta'> | undefined, processAgent?: string, nameExists?: (name: string) => boolean | Promise<boolean>): Promise<string | undefined>;
/** 从父轮快照继承，不读取 --agent 或历史身份；协调器 overlay 不外传。 */
export declare function resolveTeammateToolMode(mainSession?: Pick<Session, 'meta'>, toolMode?: ToolMode): ToolMode;
