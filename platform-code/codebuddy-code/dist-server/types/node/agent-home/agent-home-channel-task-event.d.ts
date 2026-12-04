/**
 * 任务板**事件本体**与它改动的字段集合：node 域、落盘记录、文案层与 web-ui 共用这一份。
 *
 * 零 import：目录记录（agent-home-directory）与 web-ui 都会引用它，
 * 而这两条链路都受 agent-home-web-ui-shared-imports.spec.ts 约束（不许牵出 node 侧重模块）。
 */
/** `updated` 事件改了哪几项（与 i18n 的 field.* 一一对应）。 */
export type AgentHomeChannelTaskChange = 'subject' | 'detail' | 'assignee' | 'computer' | 'refs' | 'owner' | 'executor' | 'dependencies';
/** Additive review result. The legacy `status` field keeps its exact meaning. */
export type AgentHomeChannelTaskReviewState = 'pending' | 'accepted' | 'rejected';
/** Role metadata for the review DAG; it never replaces the legacy task status. */
export type AgentHomeChannelTaskRole = 'specialist' | 'critic' | 'arbiter' | 'synthesizer';
/** Typed authority recorded for a durable review decision. */
export type AgentHomeChannelTaskReviewerRole = 'critic' | 'arbiter' | 'lead' | 'user' | 'agent';
/**
 * Immutable return binding captured when a coordinated task is created.
 * `originSessionId` alone is not enough: a HOME can contain several main
 * sessions and a late/replayed event must never be re-routed by whichever
 * session happens to be idle when it is delivered.
 */
export interface AgentHomeMainAgentBinding {
    bindingId: string;
    mainAgentId: string;
    sessionId: string;
    consumer: 'main-agent';
}
/** Evidence attached to a durable review/verdict event. `message` is used for
 * a named check or transcript artifact when no external file/issue exists. */
export interface AgentHomeChannelTaskEvidenceRef {
    kind: 'issue' | 'file' | 'pr' | 'commit' | 'url' | 'message';
    value: string;
}
export declare function isAgentHomeChannelTaskChange(value: unknown): value is AgentHomeChannelTaskChange;
/**
 * 结构化事件（落盘进频道 jsonl 的 `taskPayload`，界面按当前语言渲染）。
 * 单任务事件带 `subject`，批量事件带 `taskIds` / `subjects`。
 */
export interface AgentHomeChannelTaskEventPayload {
    type: string;
    taskId?: string;
    taskIds?: string[];
    subject?: string;
    subjects?: string[];
    ownerId?: string;
    assigneeId?: string;
    /** updated 事件改了实际执行人时：登记后的执行人（清除时缺省）。 */
    executorId?: string;
    actorId?: string;
    changes?: readonly AgentHomeChannelTaskChange[];
    /** completed / batch_done 事件对应的主会话，回执按地址投回。 */
    originSessionId?: string;
    /** 回执绑定的主 Agent 身份与稳定关联键。 */
    originMainAgentId?: string;
    correlationId?: string;
    /**
     * Durable logical execution identity for critic/arbiter verdicts.  It is
     * intentionally separate from outbox/effect ids: a retry may allocate a
     * new transport row while applying the same logical review step exactly
     * once.  Older envelopes omit it and the SQLite gate derives a stable
     * compatibility id from task/correlation/round.
     */
    stepId?: string;
    /** Immutable create-time route; workers and projections must not rewrite it. */
    mainAgentBindingId?: string;
    /** Additive task lease generation used to reject zombie completions. */
    leaseEpoch?: number;
    /** Consumer-scoped effect identity carried through every outbox envelope. */
    effectId?: string;
    /** completed 事件的验收摘要；详细证据在任务板 result 中。 */
    resultSummary?: string;
    /** Append-only evidence refs for critic/arbiter review decisions. */
    evidenceRefs?: AgentHomeChannelTaskEvidenceRef[];
    /** completed remains executor-finished; reviewState is the arbiter decision. */
    reviewState?: AgentHomeChannelTaskReviewState;
    reviewerRole?: AgentHomeChannelTaskReviewerRole;
    reviewAttempt?: number;
    /** Remaining bounded synthesis reopens after a rejected review. */
    retryBudgetRemaining?: number;
    reviewReason?: string;
    coordinationRole?: AgentHomeChannelTaskRole;
    /** Durable receipt policy used by the SQLite main-agent outbox adapter. */
    mainAgentReceiptMode?: 'all' | 'batch' | 'off';
    /** Additive return classification; result and failure notices are counted separately. */
    mailKind?: 'result' | 'failure-notice';
    /** Durable failure-notice identity. These fields are transport metadata and
     * are ignored by board projections, but retained by Web UI/Desktop. */
    noticeId?: string;
    noticeSourceOutboxId?: string;
    noticeText?: string;
    attemptIndex?: number;
    /** Failure-return execution evidence, preserved across retries. */
    attemptCount?: number;
    effectApplied?: boolean;
    terminal?: boolean;
    /** Unknown additive fields retained by tolerant client adapters. */
    extensions?: Record<string, unknown>;
}
