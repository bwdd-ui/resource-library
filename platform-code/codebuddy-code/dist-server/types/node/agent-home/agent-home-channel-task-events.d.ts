/**
 * 频道任务板的组合层：锁 → 读板 → 纯函数 mutate → 写板 → transcript 投影 → 算唤醒目标。
 *
 * 纪律：
 * - 板写必须在 withAgentHomeDirectoryLock 内；
 * - transcript 是投影不是真理：事件行写失败不回滚板；
 * - 唤醒永远在锁外（本模块只返回 wakeAgentIds / wakeText，调用方解锁后再叫）。
 */
import { type AgentHomeChannelTask, type AgentHomeChannelTaskActor, type AgentHomeChannelTaskBoard, type ChannelTaskAction, type ChannelTaskEvent } from './agent-home-channel-tasks';
import { type AgentHomeChannel, type AgentHomeDirectoryFile } from './agent-home-directory';
import type { ChannelTaskErrorCode } from './agent-home-errors';
import type { AgentHomeRoutedItem } from './agent-home-route-decision';
import type { AgentHomeSettingsSource, AgentHomeTaskReceiptMode } from './agent-home-settings';
/** Durable retry spool for task-event transcript projection failures. */
export declare function agentHomeChannelTaskProjectionPendingPath(homeDir: string, channelId: string): string;
/** Durable retry spool for route ledger accepts whose nested task create failed. */
export declare function agentHomeChannelRouteTaskPendingPath(homeDir: string, channelId: string): string;
/** Replay route-created task records left by a transient board/projection failure. */
export declare function replayPendingChannelRouteTasks(homeDir: string, channelId: string): Promise<{
    replayed: number;
    remaining: number;
}>;
export interface ApplyChannelTaskInput {
    homeDir: string;
    channelId: string;
    actor: AgentHomeChannelTaskActor;
    action: ChannelTaskAction;
    /** 自动投递到主 Agent 的回执级别；工具入口由用户设置解析。 */
    taskReceiptMode?: AgentHomeTaskReceiptMode;
    /**
     * 成员唤醒额度（运行时形态，可为 Infinity）：显式传入优先；缺省时按用户设置
     * `codebuddy.agentHome.wakeBudgetPerTask` 解析（t41：默认无限）。仅供测试直塞。
     */
    wakeBudget?: number;
    /** 唤醒额度未显式传入时的设置读取源；缺省读不到也回落无限。 */
    settingsManager?: AgentHomeSettingsSource;
    now?: number;
}
export type ApplyChannelTaskResult = {
    ok: true;
    tasks: AgentHomeChannelTask[];
    events: ChannelTaskEvent[];
    /** 板已扣预算的唤醒目标（解锁后由调用方叫）。 */
    wakeAgentIds: string[];
    /** Targets omitted because the channel currently mutes them. */
    wakeSkippedAgentIds?: string[];
    /** 给被叫醒的人看的一行摘要。 */
    wakeText: string;
    /** Board commit can succeed while the transcript projection is still pending. */
    projection: 'applied' | 'degraded';
    directory: AgentHomeDirectoryFile;
    channel: AgentHomeChannel;
    /** Present for action=route. Item refusals stay on this list; they do not fail the batch. */
    routes?: AgentHomeRoutedItem[];
} | {
    ok: false;
    error: ChannelTaskErrorCode;
    detail?: string;
};
/** 免锁读板 + 频道（GET / SSE 语义）。 */
export declare function readChannelTaskBoard(input: {
    homeDir: string;
    channelId: string;
}): Promise<{
    ok: true;
    board: AgentHomeChannelTaskBoard;
    channel: AgentHomeChannel;
    /**
     * Coordination metadata is present on every production read. Keep the
     * field optional at this boundary so older integrations/mocks that
     * only returned board + channel remain source-compatible while they
     * migrate to the canonical snapshot envelope.
     */
    coordination?: {
        schema: 2;
        mode: 'sqlite' | 'json';
        epoch?: string;
        revision: number;
        sourceHash?: string;
    };
} | {
    ok: false;
    error: ChannelTaskErrorCode;
}>;
/**
 * 回执的「凭据」段（#14）：之前只有「已完成 xxx」，主 Agent 收到一堆低信息量通知，还得回频道翻。
 * 带上 Issue / MR / commit / 证据路径，以及是否经过证据核验，主 Agent 拿着就能向用户汇报或去核对。
 */
export declare function formatTaskReceiptRefs(tasks: readonly AgentHomeChannelTask[]): string;
export declare function applyChannelTaskEvent(input: ApplyChannelTaskInput): Promise<ApplyChannelTaskResult>;
/**
 * 派单已经把对方进程拉起来之后，替 assignee 认领。
 * 一个人失败不影响其他人；进程没起来的任务保持待认领。
 */
export declare function claimTasksForStartedAssignees(input: {
    homeDir: string;
    channelId: string;
    tasks: readonly AgentHomeChannelTask[];
    startedAgentIds: readonly string[];
}): Promise<AgentHomeChannelTask[]>;
/**
 * Park a completed-task return when its bound main-agent route is no longer
 * valid.  The board is the user-visible source of truth for this terminal
 * coordination state; the mailbox is moved to an undeliverable queue by the
 * caller after this transition commits.
 */
export declare function parkChannelTaskDelivery(input: {
    homeDir: string;
    channelId: string;
    taskId: string;
    reason: string;
    now?: number;
    /** Internal callers already holding the canonical directory lock. */
    assumeLocked?: boolean;
}): Promise<boolean>;
