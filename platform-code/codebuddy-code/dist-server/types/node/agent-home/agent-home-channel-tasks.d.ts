/**
 * 频道任务板（黑板）：类型 + 落盘 IO + 纯函数 mutateBoard（领域层，无文案/HTTP/唤醒）。
 * 单写者纪律是产品语义：claim 走 CAS、只有 owner 能 complete/release；done 只能由
 * 执行器在有界 review rejection 下重开，其他路径不可变；
 * 唤醒预算按「任务 × 人」计（超限标 stalled 停叫）。
 */
import type { AgentHomeChannelTaskEventPayload, AgentHomeChannelTaskReviewerRole, AgentHomeChannelTaskReviewState, AgentHomeChannelTaskRole } from './agent-home-channel-task-event';
import type { ChannelTaskErrorCode } from './agent-home-errors';
import type { AgentHomeRouteItem, AgentHomeRouteTrigger } from './agent-home-route-decision';
export { channelTaskTone, compareChannelTasks } from './agent-home-channel-task-order';
export type AgentHomeChannelTaskStatus = 'open' | 'claimed' | 'done';
/** Stable, create-time identity for the main-agent return lane. */
export declare function agentHomeMainAgentBindingId(mainAgentId: string, sessionId: string): string;
/**
 * Internal workflow state projected additively. The wire `status` stays in the
 * legacy enum so old Web UI/Desktop clients never need to understand the DAG.
 */
export type AgentHomeChannelTaskCoordinationState = 'under_review' | 'changes_requested' | 'review_accepted' | 'synthesizing' | 'criticized' | 'arbited' | 'rejected' | 'abandoned' | 'parked' | 'delivered' | 'undeliverable';
/** Number of arbiter-driven synthesis reopens still allowed for a bound task. */
export declare const MAX_REVIEW_REOPENS = 2;
/** Default wall-clock SLA for a coordinated synthesizer waiting for review. */
export declare const DEFAULT_REVIEW_SLA_MS: number;
export interface AgentHomeChannelTaskRef {
    kind: 'issue' | 'file' | 'pr' | 'commit' | 'url';
    value: string;
}
/**
 * 可验收的任务结果。完成不是一句模型自报的 done：执行器必须把摘要和可追溯证据
 * 一起交给板子，领域层校验通过后才会把状态推进到 done。
 */
export interface AgentHomeChannelTaskResultCheck {
    name: string;
    status: 'passed' | 'failed';
    detail?: string;
}
/** How the result's executor identity was established. This is provenance, not proof of process execution. */
export type AgentHomeTaskExecutorProvenance = 'self_reported' | 'owner_reported';
export interface AgentHomeChannelTaskResult {
    summary: string;
    evidenceRefs?: AgentHomeChannelTaskRef[];
    checks?: AgentHomeChannelTaskResultCheck[];
    executorId?: string;
    executorProvenance?: AgentHomeTaskExecutorProvenance;
    reportedBy?: string;
    correlationId?: string;
}
/** kind 的运行时白名单（类型只管编译期；盘上手改/旧数据可能是任意串）。HTTP 与 domain 共用这一份。 */
export declare const TASK_REF_KINDS: ReadonlySet<string>;
export interface AgentHomeChannelTask {
    id: string;
    subject: string;
    detail?: string;
    status: AgentHomeChannelTaskStatus;
    coordinationState?: AgentHomeChannelTaskCoordinationState;
    ownerId?: string;
    /** Monotonic task claim generation; completion may present it as a fence. */
    leaseEpoch?: number;
    /** dispatch 指定的接收人：只有本人能 claim。 */
    assigneeId?: string;
    /** Optional connected computer target for execution. */
    computerId?: string;
    /**
     * 实际执行人：owner 把活私信转给别人（常是频道外的同事）时登记在这里，
     * 看板与分身据此知道「谁真正在做」，不再只看到 owner 而误派、重复劳动。
     */
    executorId?: string;
    /** 谁登记的执行人（owner / lead 的 agentId，或 'user'）；与 executorId 成对出现。 */
    delegatedBy?: string;
    delegatedAt?: number;
    refs?: AgentHomeChannelTaskRef[];
    /**
     * 手工顺序（拖拽排序）。只在**同一个色调分组内**比较：小的在前；
     * 没设过的手工顺序（老数据 / 新任务的旧写法）排在最后，按 updatedAt 倒序。
     */
    sortIndex?: number;
    /** create / dispatch 的幂等键。 */
    requestId?: string;
    createdBy: 'user' | 'agent';
    creatorAgentId?: string;
    /** 派活时所在的主会话：完成回执投回这个会话，而不是谁先空闲谁拿。 */
    originSessionId?: string;
    /** 发起这条活的主 Agent 身份，和 originSessionId 一起组成回投绑定。 */
    originMainAgentId?: string;
    /** 稳定的任务/回执关联键；重试和多窗口消费都靠它判等。 */
    correlationId?: string;
    /** Immutable create-time main-agent return binding. */
    mainAgentBindingId?: string;
    /** Additive arbiter outcome; `status` remains the legacy executor-finished field. */
    reviewState?: AgentHomeChannelTaskReviewState;
    reviewAttempt?: number;
    /** Persisted retry budget; decremented in the same transition as rejection. */
    reviewRetryBudget?: number;
    /** Durable count of rejected review decisions for this task. */
    rejectionCount?: number;
    reviewedAt?: number;
    reviewedBy?: string;
    reviewReason?: string;
    /** Additive review-DAG role; omitted means legacy direct return behavior. */
    coordinationRole?: AgentHomeChannelTaskRole;
    /** Stable logical step identity used by downstream dependsOnStepIds. */
    stepId?: string;
    /** Explicit durable DAG edges. A task may not claim until every listed
     * logical review step has an applied, accepted ruling in SQLite. */
    dependsOnStepIds?: string[];
    /** 只有通过结果闸门后才会写入；用户代收尾会留下 acceptedBy=user。 */
    result?: AgentHomeChannelTaskResult;
    acceptedAt?: number;
    acceptedBy?: string;
    /** 每人对本任务的自动唤醒次数（只增不减）。 */
    wakeCounts?: Record<string, number>;
    stalled?: boolean;
    stalledReason?: 'wake_budget';
    createdAt: number;
    updatedAt: number;
    doneAt?: number;
    /**
     * 完成时附带的 file / commit 证据经本机核实（文件存在、commit 可解析）的时间。
     * 缺省 = 完成未经证据核验（用户在 UI 里直接勾掉、或旧数据），看板据此标出来。
     */
    evidenceVerifiedAt?: number;
}
export interface AgentHomeChannelTaskBoard {
    version: 1;
    tasks: AgentHomeChannelTask[];
    /**
     * 下一个要发的任务号。删了任务也要往上走——id 复用会让时间线里的 t3
     * 前后指的不是同一条活（历史是 append-only 的，不能重编号）。
     */
    nextTaskId?: number;
}
/** 任务板文件：channels/<id>.tasks.json。文件名 = channel.id，不是显示名。 */
export declare function agentHomeChannelTasksPath(homeDir: string, channelId: string): string;
export declare const EMPTY_CHANNEL_TASK_BOARD: AgentHomeChannelTaskBoard;
/** 整文件不是 JSON。读方不得把它当成空板，写方不得覆盖它。 */
export declare class AgentHomeChannelTaskBoardCorruptError extends Error {
    constructor(message?: string);
}
export declare function parseAgentHomeChannelTaskBoard(raw: string): AgentHomeChannelTaskBoard;
/** 免锁读（GET / 看板快照语义）。缺文件当空板；坏 JSON 抛出，禁止读成空板后再写回。 */
export declare function readAgentHomeChannelTasksSync(homeDir: string, channelId: string): AgentHomeChannelTaskBoard;
/** 锁内写：tmp + rename，避免半截 JSON。 */
export declare function writeAgentHomeChannelTasks(homeDir: string, channelId: string, board: AgentHomeChannelTaskBoard): Promise<void>;
export type AgentHomeChannelTaskActor = {
    kind: 'agent';
    agentId: string;
    isLead: boolean;
} | {
    kind: 'user';
};
export type ChannelTaskEventType = 'created' | 'claimed' | 'completed' | 'reviewed'
/** Review SLA expiry; additive to the legacy task status and never a main-mail send. */
 | 'review_timeout' | 'released' | 'dispatched' | 'nudged' | 'escalated' | 'stalled'
/** 板上最后一项也完成了：这一批结束了，该有人回报委托人（lead 的活）。 */
 | 'batch_done'
/** 改了任务本身（标题 / 细节 / 指派 / 引用）：编排与用户都能纠错。 */
 | 'updated'
/** 从板上撤掉一条（历史行留在时间线里，这一行记谁撤的）。 */
 | 'deleted';
/**
 * 结构化事件：文案由 copy 层生成，这里只给数据。
 * 形状与落盘记录 / web-ui 共用 `agent-home-channel-task-event`（那份是 SSOT）。
 */
export type ChannelTaskEvent = AgentHomeChannelTaskEventPayload & {
    type: ChannelTaskEventType;
};
export type ChannelTaskAction = {
    type: 'create';
    subject: string;
    detail?: string;
    assignAgentId?: string;
    computerId?: string;
    refs?: AgentHomeChannelTaskRef[];
    requestId?: string;
    /** 发起这条活的主会话：完成回执按地址投回。 */
    originSessionId?: string;
    originMainAgentId?: string;
    correlationId?: string;
    coordinationRole?: AgentHomeChannelTaskRole;
    stepId?: string;
    dependsOnStepIds?: string[];
} | {
    type: 'claim';
    taskId: string;
} | {
    type: 'update';
    taskId: string;
    /** 只传要改的字段；`null` 表示清空（细节 / 取消指派 / 清空引用），不传表示不动。 */
    subject?: string;
    detail?: string | null;
    assignAgentId?: string | null;
    computerId?: string | null;
    /** 登记实际执行人（私信转派）；`null` = 清除登记。 */
    executorId?: string | null;
    /** 整表替换（UI 的加/删引用都在客户端算好整份传上来）。 */
    refs?: AgentHomeChannelTaskRef[] | null;
    /**
     * 整表替换依赖（`null` / 空数组 = 解除全部依赖）。只有 lead / 用户能改，且只对还没人领取的任务生效：
     * 上游被判 abandoned 后，下游靠它改指向替代步骤或解除依赖，不必删任务重建。
     */
    dependsOnStepIds?: string[] | null;
} | {
    type: 'delete';
    taskId: string;
}
/** 同组内重排：`toIndex` 是这一组（停滞 / 进行中 / 待认领 / 已完成）里的目标位次。 */
 | {
    type: 'move';
    taskId: string;
    toIndex: number;
} | {
    type: 'complete';
    taskId: string;
    refs?: AgentHomeChannelTaskRef[];
    result?: AgentHomeChannelTaskResult;
    leaseEpoch?: number;
    /** 调用方已在本机核实过 refs 里的 file / commit 证据（领域层只落盘，不碰文件系统）。 */
    evidenceVerified?: boolean;
} | {
    type: 'review';
    taskId: string;
    state: Exclude<AgentHomeChannelTaskReviewState, 'pending'>;
    reason?: string;
    attempt?: number;
    /** Optional durable logical step identity; retries may reuse it. */
    stepId?: string;
    evidenceRefs?: AgentHomeChannelTaskRef[];
    reviewerRole?: AgentHomeChannelTaskReviewerRole;
} | {
    type: 'review_timeout';
    taskId: string;
    maxAgeMs?: number;
} | {
    type: 'release';
    taskId: string;
} | {
    type: 'dispatch';
    items: {
        subject: string;
        detail?: string;
        assignAgentId: string;
        computerId?: string;
        refs?: AgentHomeChannelTaskRef[];
        originSessionId?: string;
        originMainAgentId?: string;
        correlationId?: string;
        coordinationRole?: AgentHomeChannelTaskRole;
        stepId?: string;
        dependsOnStepIds?: string[];
    }[];
    requestId?: string;
} | {
    type: 'escalate';
    mode: 'nudge' | 'release';
    taskIds?: string[];
    maxStaleMs?: number;
}
/**
 * DSH orchestrator_route：先记账，提交成功后才允许把 accept 落成任务。
 * 一条拒绝不影响同批其余决定。
 */
 | {
    type: 'route';
    intake?: AgentHomeRouteTrigger[];
    handbacks?: {
        ticketId: string;
        triggerId: string;
        reason: string;
    }[];
    decisions: AgentHomeRouteItem[];
};
export interface ChannelTaskMutationInput {
    board: AgentHomeChannelTaskBoard;
    actor: AgentHomeChannelTaskActor;
    action: ChannelTaskAction;
    now: number;
    /** 频道 lead（agentId）；缺省 = user-as-lead。竞态外的唤醒目标用。 */
    leadAgentId?: string;
    /** 单板任务上限，默认 MAX_TASKS_PER_CHANNEL（测试可覆盖）。 */
    maxTasks?: number;
    /** 活板上保留的已完成任务数，默认 DONE_TASKS_RETAIN（测试可覆盖）。 */
    doneTaskRetain?: number;
    /** 唤醒预算，默认 MAX_WAKE_PER_TASK_PER_AGENT（测试可覆盖）。 */
    wakeBudget?: number;
    /** Present when the caller can see the coordination store for this channel. */
    homeDir?: string;
    channelId?: string;
}
export interface ChannelTaskMutationSuccess {
    ok: true;
    board: AgentHomeChannelTaskBoard;
    events: ChannelTaskEvent[];
    /** 需要叫醒的人（已扣预算；预算耗尽的人不在内，任务已标 stalled）。 */
    wakeAgentIds: string[];
    /** 本次操作直接涉及的任务（工具返回值用）。 */
    tasks: AgentHomeChannelTask[];
}
export type ChannelTaskMutationResult = ChannelTaskMutationSuccess | {
    ok: false;
    error: ChannelTaskErrorCode;
    detail?: string;
};
export declare function normalizeTaskSubject(subject: string): string;
/** 把外部结果收窄成可落盘、可审计的验收凭证；空结果返回 undefined。 */
export declare function sanitizeTaskResult(raw: unknown): AgentHomeChannelTaskResult | undefined;
export type TaskCompletionReport = {
    ok: true;
    provenance: AgentHomeTaskExecutorProvenance;
} | {
    ok: false;
};
/**
 * Who may turn a task done, and how that identity is recorded.
 * The registered executor reports themselves. The claim owner, the agent who
 * registered the delegate, or the lead may report for that delegate. Anyone
 * else is refused and the task stays where it is.
 */
export declare function classifyTaskCompletionReport(task: Pick<AgentHomeChannelTask, 'executorId' | 'ownerId' | 'delegatedBy'>, actor: AgentHomeChannelTaskActor): TaskCompletionReport;
export declare function mutateChannelTaskBoard(input: ChannelTaskMutationInput): ChannelTaskMutationResult;
