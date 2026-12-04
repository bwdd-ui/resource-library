/**
 * Agent Home coordination core (SQLite slice).
 *
 * SQLite is the default product coordination backend.  The JSON task board
 * remains a compatibility projection, while SQLite owns the transaction that
 * commits a board revision, its transition events, and consumer outbox rows.
 * Set the coordination environment variable to `json` only for an explicit
 * legacy compatibility/migration participant; a HOME marker still prevents a
 * mixed-version rollout from silently sharing a HOME.
 */
import type { AgentHomeChannelTaskReviewerRole } from './agent-home-channel-task-event';
import type { AgentHomeChannelTask, AgentHomeChannelTaskBoard, ChannelTaskEvent } from './agent-home-channel-tasks';
export declare const AGENT_HOME_COORDINATION_ENV = "AGENT_HOME_COORDINATION_STORE";
export declare const AGENT_HOME_COORDINATION_MODE = "sqlite";
export declare const AGENT_HOME_COORDINATION_LEGACY_MODE = "json";
/** Diagnostic-only crash point used by the real product crash probe. */
export declare const AGENT_HOME_COORDINATION_FAULT_ENV = "AGENT_HOME_COORDINATION_FAULT";
/** Probe-only crash point between step registration and ruling commit. */
export declare const AGENT_HOME_COORDINATION_RULING_FAULT_ENV = "AGENT_HOME_COORDINATION_RULING_FAULT";
/** Diagnostic-only migration crash point used by the backfill probe. */
export declare const AGENT_HOME_COORDINATION_MIGRATION_FAULT_ENV = "AGENT_HOME_COORDINATION_MIGRATION_FAULT";
/** Probe-only barrier: pause after the sqlite mode marker is durable but before
 * the directory lock is released, so a legacy straddler can be raced against
 * the exact cutover boundary. */
export declare const AGENT_HOME_COORDINATION_MIGRATION_BARRIER_ENV = "AGENT_HOME_COORDINATION_MIGRATION_BARRIER";
/** Lab-only switch to leave committed outbox rows pending for a dispatcher probe. */
export declare const AGENT_HOME_COORDINATION_DEFER_DISPATCH_ENV = "AGENT_HOME_COORDINATION_DEFER_DISPATCH";
/** Probe-only crash point after dead-letter+notice_pending commit. */
export declare const AGENT_HOME_COORDINATION_NOTICE_FAULT_ENV = "AGENT_HOME_COORDINATION_NOTICE_FAULT";
/** Probe-only delay held inside the projection lock to force concurrent rebuilders to overlap. */
export declare const AGENT_HOME_COORDINATION_PROJECTION_DELAY_ENV = "AGENT_HOME_COORDINATION_PROJECTION_DELAY_MS";
/** Maximum number of external delivery attempts before an outbox row is quarantined. */
export declare const AGENT_HOME_COORDINATION_OUTBOX_MAX_ATTEMPTS_ENV = "AGENT_HOME_COORDINATION_OUTBOX_MAX_ATTEMPTS";
/** Hard upper bound for one claimed outbox lease, including renewals. */
export declare const AGENT_HOME_COORDINATION_MAX_LEASE_AGE_ENV = "AGENT_HOME_COORDINATION_MAX_LEASE_AGE_MS";
/** Maximum number of expired leases reconciled by one idle tick. */
export declare const AGENT_HOME_COORDINATION_LEASE_SWEEP_LIMIT_ENV = "AGENT_HOME_COORDINATION_LEASE_SWEEP_LIMIT";
/** Strict task lease-token validation used during the staged SQLite rollout. */
export declare const AGENT_HOME_COORDINATION_TASK_LEASE_STRICT_ENV = "AGENT_HOME_COORDINATION_TASK_LEASE_STRICT";
export declare const AGENT_HOME_COORDINATION_MODE_FILE = "coordination-mode.json";
export type AgentHomeCoordinationMode = 'json' | 'sqlite';
interface AgentHomeCoordinationModeMarker {
    mode: AgentHomeCoordinationMode;
    epoch: string;
    createdAt: number;
    /**
     * `cutover` is an in-flight migration fence.  A production caller may
     * never create/consume work while this phase is visible; only the
     * migration coordinator may move it to `ready`.
     *
     * The field is additive so old JSON markers (which have no phase) remain
     * readable and are treated as ready after their backend mode matches.
     */
    phase?: 'cutover' | 'ready';
}
export interface AgentHomeCoordinationEventRow {
    channelId: string;
    revision: number;
    eventIndex: number;
    type: string;
    payload: ChannelTaskEvent;
    /** Internal post-transition checkpoint; never exposed to clients. */
    boardSnapshot?: AgentHomeChannelTaskBoard;
    createdAt: number;
}
export interface AgentHomeCoordinationSnapshot {
    board: AgentHomeChannelTaskBoard;
    revision: number;
}
export interface AgentHomeCoordinationStats {
    channelId: string;
    coordinationMode: AgentHomeCoordinationMode;
    revision: number;
    eventCount: number;
    pendingOutbox: number;
    outboxByConsumer: Record<string, number>;
}
export interface AgentHomeCoordinationAuditRow {
    auditId: number;
    channelId: string;
    taskId?: string;
    kind: string;
    reason: string;
    revision?: number;
    createdAt: number;
}
export interface AgentHomeVerdictEvidenceRow {
    evidenceId: string;
    channelId: string;
    taskId: string;
    correlationId?: string;
    round: number;
    kind: string;
    value: string;
    createdAt: number;
}
export interface AgentHomeVerdictDecisionRow {
    channelId: string;
    taskId: string;
    correlationId?: string;
    /** Logical review execution identity; retries share this id. */
    stepId?: string;
    round: number;
    decision: 'accepted' | 'rejected';
    reviewerId: string;
    reviewerRole: AgentHomeChannelTaskReviewerRole;
    evidenceIds: string[];
    reason?: string;
    revision: number;
    createdAt: number;
}
export interface AgentHomeCoordinationOutboxRow {
    outboxId: string;
    channelId: string;
    revision: number;
    eventIndex: number;
    consumerId: string;
    /** Immutable routing scope captured when the outbox row is enqueued. */
    consumerScope: 'main-agent' | 'web-ui' | 'desktop';
    effectKey: string;
    /** Immutable workflow identity carried through every delivery phase. */
    correlationId: string;
    /** Logical review step carried through transport retries. */
    stepId?: string;
    payload: ChannelTaskEvent;
    attempts: number;
    /** Monotonic lease generation; stale workers cannot ack a reclaimed row. */
    leaseEpoch: number;
}
/** Canonical mapping for one logical review step and one consumer lane. */
export interface AgentHomeCoordinationStepIdentityRow {
    stepId: string;
    channelId: string;
    taskId?: string;
    correlationId: string;
    consumerScope: 'main-agent' | 'web-ui' | 'desktop';
    canonicalOutboxId: string;
    /** Number of transport rows allocated for this logical step. */
    attemptCount: number;
    rulingStatus: 'pending' | 'applied' | 'dead_lettered';
    appliedAt?: number;
    createdAt: number;
}
export interface AgentHomeCoordinationRulingInput {
    stepId: string;
    channelId: string;
    taskId: string;
    correlationId: string;
    outboxId: string;
    consumerScope: 'main-agent' | 'web-ui' | 'desktop';
    round: number;
    decision: 'accepted' | 'rejected';
    reviewerId: string;
    reviewerRole: AgentHomeChannelTaskReviewerRole;
    evidenceIds?: readonly string[];
    reason?: string;
    revision: number;
    now?: number;
}
export type AgentHomeCoordinationRulingApplyResult = {
    status: 'applied';
    stepId: string;
    outboxId: string;
} | {
    status: 'deduplicated';
    stepId: string;
    canonicalOutboxId: string;
};
export interface AgentHomeCoordinationAckResult {
    acked: boolean;
    observed: boolean;
}
export type AgentHomeCoordinationEffectPreparation = {
    status: 'send';
} | {
    status: 'already-observed';
} | {
    status: 'busy';
} | {
    status: 'rejected';
};
export type AgentHomeApplicationClaim = {
    status: 'claimed';
    consumerId: string;
    applicationId: string;
    outboxId: string;
    correlationId: string;
    leaseEpoch: number;
} | {
    status: 'applied';
    consumerId: string;
    applicationId: string;
    outboxId: string;
    correlationId: string;
} | {
    status: 'busy';
    consumerId: string;
    applicationId: string;
    outboxId: string;
    correlationId: string;
};
export interface AgentHomeMainSessionRebindInput {
    outboxId: string;
    correlationId: string;
    originMainAgentId: string;
    originSessionId: string;
    mainAgentBindingId: string;
    reboundSessionId: string;
    /** Last user prompt observed in the live replacement session. */
    userPromptAt: number;
    /** Active-session pointer must point to the same replacement session. */
    activeSessionId: string;
    activeSessionAt: number;
    reason?: string;
}
export type AgentHomeMainSessionRebindResult = {
    status: 'rebound';
    outboxId: string;
    correlationId: string;
    reboundSessionId: string;
} | {
    status: 'already-rebound';
    outboxId: string;
    correlationId: string;
    reboundSessionId: string;
} | {
    status: 'rejected';
    reason: string;
};
export interface AgentHomeAcceptedResult {
    channelId: string;
    taskId: string;
    correlationId: string;
    revision: number;
    acceptedAt?: number;
    result: NonNullable<AgentHomeChannelTask['result']>;
}
export interface AgentHomeFanInBarrier {
    channelId: string;
    correlationId: string;
    expectedTaskIds: string[];
    status: 'pending' | 'ready' | 'completed';
    revision?: number;
}
export type AgentHomeCoordinationMigrationStatus = 'migrated' | 'already-migrated';
export interface AgentHomeCoordinationMigrationResult {
    status: AgentHomeCoordinationMigrationStatus;
    channelId: string;
    revision: number;
    modeEpoch: string;
    sourceBoardHash: string;
}
export declare function isAgentHomeCoordinationStoreEnabled(): boolean;
export declare function agentHomeCoordinationDbPath(homeDir: string): string;
export declare function agentHomeCoordinationModePath(homeDir: string): string;
/**
 * Pin one HOME to one coordination backend.  This is intentionally a small
 * file beside the store rather than a process-local env check: a second
 * process using the opposite backend must fail before it can mutate a board.
 */
export declare function assertAgentHomeCoordinationMode(homeDir: string): AgentHomeCoordinationModeMarker;
/**
 * Startup-only invariant for production adapters.
 *
 * `assertAgentHomeCoordinationMode` intentionally creates a marker for the
 * compatibility JSON path and for first-use SQLite tests.  A long-lived
 * production drain must be stricter: it cannot silently pin an un-migrated
 * HOME or open a database with a different durability contract.  This check
 * is read-only with respect to the HOME (it does not create the marker, the
 * database, or a new epoch), so all three drain callers can fail closed before
 * claiming a file.
 */
export declare function assertAgentHomeCoordinationStartup(homeDir: string): AgentHomeCoordinationModeMarker;
/**
 * Initialize the default SQLite authority for a first channel transition.
 *
 * Strict readers intentionally refuse an unpinned HOME, but the first
 * product write still needs a single, explicit bootstrap point. Keeping this
 * helper on the coordination store means the channel event executor can seed
 * the marker, WAL pragmas, schema and capability triggers before it performs
 * its read-modify-write transition; long-lived drains continue to use the
 * read-only startup gate.
 */
export declare function ensureAgentHomeCoordinationStore(homeDir: string): void;
/**
 * Product startup gate. Fresh homes are initialized into the default SQLite
 * backend before the strict read-only fence runs; an existing JSON marker is
 * never silently rewritten and therefore still fails closed until an
 * explicit migration has completed.
 */
export declare function ensureAgentHomeCoordinationStartup(homeDir: string): AgentHomeCoordinationModeMarker;
/** Read persisted clock evidence for probes and operator diagnostics. */
export declare function readAgentHomeCoordinationClockSync(homeDir: string): {
    lastWallMs: number;
    logicalMs: number;
    jumpCount: number;
    discontinuityCount: number;
} | undefined;
export interface AgentHomeCoordinationAdvancerLease {
    acquired: boolean;
    ownerId: string;
    leaseEpoch: number;
    leaseUntil: number;
}
/**
 * Daemon and wake-broker share one durable idle advancer lease. `hostRole` is
 * metadata only; takeover is decided by the SQLite owner/epoch CAS so a
 * second role cannot advance clocks or dispatch sinks concurrently.
 */
export declare function claimAgentHomeCoordinationAdvancerSync(homeDir: string, ownerId: string, leaseMs?: number): AgentHomeCoordinationAdvancerLease;
export interface AgentHomeCoordinationClockTickResult {
    /** Persisted monotonic wall value used for every lease/SLA decision. */
    logicalMs: number;
    /** Previous persisted logical value before this tick. */
    previousLogicalMs: number;
    /** Number of leased transport rows returned to pending in this tick. */
    expiredOutboxLeases: number;
    /** Number of rows whose lease was already expired when observed. */
    expiredOutboxCandidates: number;
    /** The bounded sweep limit used by this tick. */
    leaseSweepLimit: number;
}
/**
 * Advance the coordination clock and reconcile crashed transport leases even
 * when there is no inbound channel traffic.
 *
 * This is the durable idle gate.  It deliberately does not claim work: a
 * ticker must never reserve an effect and then disappear.  Instead it moves
 * only expired leased rows back to `pending` under the same fenced SQLite
 * transaction.  The normal shared drain then claims those rows and applies
 * the retry/dead-letter budget.  The capability function installed by
 * `openCoordinationDb` protects both the clock write and the lease release;
 * raw SQLite handles cannot become a second scheduler.
 *
 * `observedWallMs` is optional and exists for deterministic cross-process
 * probes.  Production callers omit it and use the host wall sample, while
 * the persisted logical value remains monotonic across backwards jumps.
 */
export declare function advanceAgentHomeCoordinationClockSync(homeDir: string, observedWallMs?: number, leaseSweepLimit?: number): AgentHomeCoordinationClockTickResult;
/** Read the durability pragmas from a store-owned connection. */
export declare function readAgentHomeCoordinationDurabilitySync(homeDir: string): {
    journalMode: string;
    busyTimeoutMs: number;
    synchronous: string;
};
/**
 * Channel-scope an implicit coordination key.
 * Legacy bare keys already stored in SQLite are not rewritten; callers that
 * still hold those rows keep reading them. New writes and lookups of newly
 * assigned ids use `${channelId}:${rawId}` and do not double-prefix a value
 * that already starts with `${channelId}:`.
 */
export declare function channelScopedImplicitId(channelId: string, rawId: string): string;
export type CoordinationRulingAmendment = {
    outcome: 'no-ruling';
} | {
    outcome: 'identical';
} | {
    outcome: 'applied';
    fromDecision: string;
    toDecision: string;
} | {
    outcome: 'rejected';
    cause: 'not-one-way' | 'budget-exhausted' | 'forbidden';
};
export interface AgentHomeTaskLifecycleRow {
    channelId: string;
    taskId: string;
    status: AgentHomeChannelTask['status'];
    coordinationState?: AgentHomeChannelTask['coordinationState'];
    reviewState?: AgentHomeChannelTask['reviewState'];
    leaseEpoch: number;
    revision: number;
    updatedAt: number;
}
export declare function readAgentHomeTaskLifecycleRowsSync(homeDir: string, channelId: string): AgentHomeTaskLifecycleRow[];
/** Validate a raw compatibility projection before a legacy daemon imports it. */
export declare function assertAgentHomeCoordinationProjectionFence(homeDir: string, raw: string): void;
/**
 * Validate a compatibility projection against the committed SQLite revision.
 *
 * Epoch validation alone only rejects a stale backend.  A writer can still
 * leave a perfectly valid, older JSON file behind after SQLite COMMIT and
 * before the temp-file rename.  Readers that inspect the compatibility file
 * directly must reject that snapshot instead of treating it as current.
 */
export declare function assertAgentHomeCoordinationProjectionFresh(homeDir: string, channelId: string, raw: string): void;
/**
 * Convert one existing JSON channel into SQLite while the HOME is quiesced.
 * The source board is copied into `channel_state` at revision 0, then the mode
 * epoch is flipped. No synthetic event or outbox is emitted for historical
 * rows: only future transitions create effects. If the process dies after the
 * SQLite commit and before the mode flip, a later invocation sees the same
 * channel_state and completes the flip idempotently.
 */
export declare function migrateAgentHomeJsonChannelToSqlite(input: {
    homeDir: string;
    channelId: string;
    board: AgentHomeChannelTaskBoard;
    jsonProjectionPath: string;
}): Promise<AgentHomeCoordinationMigrationResult>;
/** Read the transactionally committed board. Returns undefined before first SQLite write. */
export declare function readAgentHomeCoordinationBoardSync(homeDir: string, channelId: string): AgentHomeCoordinationSnapshot | undefined;
/**
 * Materialize the first empty board for a newly-created channel.
 *
 * A channel is created in the Agent Home directory before its first task
 * transition.  In SQLite mode that means a valid, empty board has no
 * `channel_state` row yet.  Readers must be able to publish a revision-0
 * snapshot for that state; otherwise the GET/SSE path turns a normal empty
 * board into AGENT_HOME_COORDINATION_SNAPSHOT_MISSING.  The operation is
 * idempotent and never emits an event or outbox effect.
 */
export declare function ensureAgentHomeCoordinationBoardSync(homeDir: string, channelId: string, board: AgentHomeChannelTaskBoard): AgentHomeCoordinationSnapshot;
/**
 * Wire-level snapshot identity shared by the Web UI and CodeBuddy Desktop.
 *
 * The task array is intentionally left in its legacy shape; this additive
 * envelope lets both clients discard an older SSE/GET frame after a newer
 * SQLite revision has already been observed. JSON mode keeps the same shape
 * with revision zero so old daemons remain readable during rollout.
 */
export interface AgentHomeCoordinationEnvelope {
    schema: 2;
    mode: AgentHomeCoordinationMode;
    epoch?: string;
    revision: number;
    sourceHash?: string;
}
/** Keep the published tasks and their revision/hash from the same canonical read. */
export declare function readAgentHomeCoordinationSnapshotSync(homeDir: string, channelId: string, board: AgentHomeChannelTaskBoard): {
    board: AgentHomeChannelTaskBoard;
    coordination: AgentHomeCoordinationEnvelope;
};
export declare function readAgentHomeCoordinationEnvelopeSync(homeDir: string, channelId: string, board?: AgentHomeChannelTaskBoard): AgentHomeCoordinationEnvelope;
/**
 * Advance the projection watermark only after the compatibility JSON board
 * has actually been written.  Reading `channel_state` is not enough: a
 * process can read the committed SQLite row and die before the Web/Desktop
 * projection is repaired.  Keeping this write separate makes the main-agent
 * return gate reflect the real observable projection rather than a read side
 * effect.
 */
export declare function markAgentHomeProjectionAppliedSync(homeDir: string, channelId: string, revision: number): void;
/**
 * Re-drive a missed compatibility projection from the SQLite canonical board.
 * This is deliberately called by the shared coordination outbox dispatcher,
 * so a crash after COMMIT and before JSON projection self-heals on the next
 * Web UI, Desktop, or main-agent drain.  The revision is re-read after the
 * write; if a newer transition won the race, the loop writes the newest board
 * before marking its watermark.
 */
export declare function repairAgentHomeCoordinationProjection(homeDir: string, channelId: string, jsonProjectionPath: string): Promise<number | undefined>;
export declare function readAgentHomeProjectionWatermarkSync(homeDir: string, channelId: string): number;
/**
 * Read the durable coordination history, including internal state
 * checkpoints.  `payload` is the additive client-facing event envelope;
 * `boardSnapshot` is deliberately kept below the Agent Home wire boundary so
 * a fresh process can rebuild the exact committed board without depending on
 * prompt text or a lossy projection.
 */
export declare function readAgentHomeCoordinationEventsSync(homeDir: string, channelId: string): AgentHomeCoordinationEventRow[];
/**
 * Return the exact board checkpoint captured with one durable event. Outbox
 * delivery may run after later task transitions, so consumers must evaluate
 * returnability and routing against the event's committed state rather than
 * whichever mutable projection happens to be current at retry time.
 * Missing `state_json` means a legacy row. An unreadable checkpoint throws;
 * it is not the same as a missing one.
 */
export declare function readAgentHomeCoordinationEventSnapshotSync(homeDir: string, channelId: string, revision: number, eventIndex: number): AgentHomeChannelTaskBoard | undefined;
/**
 * Rebuild the latest board checkpoint from the durable event history.  This is
 * intentionally independent of the JSON projection and is used by migration
 * and replay probes before a projection is repaired.
 */
export declare function replayAgentHomeCoordinationBoardSync(homeDir: string, channelId: string): AgentHomeCoordinationSnapshot | undefined;
/**
 * Commit a board transition, event journal, and consumer outbox in one SQLite
 * transaction.  JSON is written only after COMMIT as a legacy projection.
 */
export declare function commitAgentHomeChannelTaskTransition(input: {
    homeDir: string;
    channelId: string;
    boardBefore: AgentHomeChannelTaskBoard;
    boardAfter: AgentHomeChannelTaskBoard;
    events: readonly ChannelTaskEvent[];
    mainAgentReceiptMode?: 'all' | 'batch' | 'off';
    now: number;
    jsonProjectionPath: string;
}): Promise<number>;
/** Used by non-transition callers/tests to seed or repair a projection. */
export declare function writeAgentHomeCoordinationBoard(homeDir: string, channelId: string, board: AgentHomeChannelTaskBoard, jsonProjectionPath: string): Promise<void>;
export declare function readAgentHomeCoordinationStatsSync(homeDir: string, channelId: string): AgentHomeCoordinationStats | undefined;
/**
 * A channel cannot be physically purged while durable deliveries still await
 * consumers.  The directory row is the user-visible tombstone boundary; the
 * coordination outbox must drain first so a late wake/receipt never targets a
 * channel whose history has already been removed.
 */
export declare function assertAgentHomeCoordinationChannelPurgeSafe(homeDir: string, channelId: string): void;
/**
 * Explicit purge already has a confirmation token. Pending and leased
 * deliveries for that channel must not keep the directory row alive.
 */
export declare function retireAgentHomeCoordinationChannelDeliveries(homeDir: string, channelId: string): number;
export declare function readAgentHomeCoordinationAuditSync(homeDir: string, channelId: string): AgentHomeCoordinationAuditRow[];
export declare function readAgentHomeVerdictEvidenceSync(homeDir: string, channelId: string, taskId?: string): AgentHomeVerdictEvidenceRow[];
export declare function readAgentHomeVerdictDecisionsSync(homeDir: string, channelId: string, taskId?: string): AgentHomeVerdictDecisionRow[];
/** Inspect the canonical transport tuple(s) for one logical review step. */
export declare function readAgentHomeCoordinationStepIdentitiesSync(homeDir: string, stepId?: string): AgentHomeCoordinationStepIdentityRow[];
/**
 * Persist the canonical tuple before a reviewer starts an external/model
 * step. A retry with a fresh outbox id increments attempt_count but never
 * changes the first (canonical) outbox id.
 */
export declare function registerAgentHomeCoordinationStepSync(homeDir: string, input: Pick<AgentHomeCoordinationRulingInput, 'stepId' | 'channelId' | 'taskId' | 'correlationId' | 'outboxId' | 'consumerScope'>, now?: number): void;
/**
 * Apply one critic/arbiter ruling under the logical step gate. It is safe for
 * a new outbox id to call this after a crashed worker: an already applied step
 * returns `deduplicated` and never inserts a second verdict row.
 */
export declare function applyAgentHomeCoordinationRulingSync(homeDir: string, input: AgentHomeCoordinationRulingInput): AgentHomeCoordinationRulingApplyResult;
/** Pin a fan-in evidence set once. Later retries cannot silently widen/narrow it. */
export declare function createAgentHomeFanInBarrier(homeDir: string, channelId: string, correlationId: string, expectedTaskIds: readonly string[], now?: number): boolean;
export declare function readAgentHomeFanInBarrierSync(homeDir: string, channelId: string, correlationId: string): AgentHomeFanInBarrier | undefined;
/** Re-evaluate a pinned fan-in set from durable board state. */
export declare function evaluateAgentHomeFanInBarrier(homeDir: string, channelId: string, correlationId: string): AgentHomeFanInBarrier | undefined;
/**
 * Fan-in reads accepted task results from the durable board snapshot, not from
 * mailbox files.  Acked outbox rows may be compacted independently while an
 * open correlation still retains its evidence chain in channel_state.
 */
export declare function readAgentHomeAcceptedResultsByCorrelationSync(homeDir: string, channelId: string, correlationId: string): AgentHomeAcceptedResult[];
/**
 * Authorize one live main-session replacement for an existing canonical
 * delivery. Rebinding is deliberately a receiver-side operation: the
 * outbox/delivery identity and immutable origin binding remain unchanged, and
 * only a fresh session with a real user turn may become the destination.
 *
 * The caller supplies the current active-session pointer and user-prompt
 * timestamp as proof of liveness. The store independently verifies the
 * canonical delivery row and its payload, so a hand-crafted mailbox file or a
 * mismatched origin/binding can never mint a route. The first concurrent
 * replacement wins under BEGIN IMMEDIATE; subsequent windows either observe
 * the same authorization or receive a deterministic rejection.
 */
export declare function authorizeAgentHomeMainSessionRebindSync(homeDir: string, input: AgentHomeMainSessionRebindInput, now?: number): AgentHomeMainSessionRebindResult;
/** Read durable live-rebind evidence for probes and operator diagnostics. */
export declare function readAgentHomeMainSessionRebindsSync(homeDir: string, outboxId?: string): Array<{
    outboxId: string;
    correlationId: string;
    originMainAgentId: string;
    originSessionId: string;
    mainAgentBindingId: string;
    reboundSessionId: string;
    authorizedAt: number;
}>;
/**
 * Materialize pending failure notices into the main-agent outbox. It is safe
 * to call on every drain: the notice id and unique source/correlation keys
 * make redrive converge to one synthetic outbox row.
 */
export declare function materializeAgentHomeFailureNotices(homeDir: string, limit?: number): number;
export interface AgentHomeFailureNoticeDisposition {
    noticeId: string;
    sourceOutboxId: string;
    correlationId: string;
    status: 'notice_pending' | 'notice_sent' | 'notice_dead_lettered';
    attempts: number;
    terminal: boolean;
    noticeOutboxId?: string;
    sentAt?: number;
}
/** Read the durable failure-notice disposition for diagnostics/resume logic. */
export declare function readAgentHomeFailureNoticeSync(homeDir: string, correlationId: string): AgentHomeFailureNoticeDisposition | undefined;
/** Claim pending/expired outbox rows for one consumer. A lease is consumer-scoped. */
export declare function claimAgentHomeCoordinationOutbox(homeDir: string, consumerId: string, limit?: number, leaseMs?: number): AgentHomeCoordinationOutboxRow[];
/**
 * Reserve the external effect under the exact fenced outbox lease before any
 * side effect runs. A crash after this reservation leaves a prepared intent;
 * reclaiming the row with a newer lease epoch may take it over. An observed
 * ledger row is terminal and lets the dispatcher acknowledge a replay without
 * sending the external effect again.
 */
export declare function prepareAgentHomeCoordinationOutboxEffect(homeDir: string, row: Pick<AgentHomeCoordinationOutboxRow, 'outboxId' | 'consumerId' | 'effectKey' | 'correlationId' | 'leaseEpoch' | 'stepId'>): AgentHomeCoordinationEffectPreparation;
/**
 * Record that the external visibility action completed for this lease.  The
 * mailbox/file write or UI wake happens before this marker; if the process
 * dies first, the stable outbox identity remains prepared and the next drain
 * redrives it.  A stale worker cannot mark a newer lease visible.
 */
export declare function markAgentHomeCoordinationDeliveryVisible(homeDir: string, row: Pick<AgentHomeCoordinationOutboxRow, 'outboxId' | 'consumerId' | 'correlationId' | 'leaseEpoch' | 'effectKey'>): boolean;
/** Commit an external consumer effect and ack the exact leased outbox row. */
export declare function ackAgentHomeCoordinationOutbox(homeDir: string, row: Pick<AgentHomeCoordinationOutboxRow, 'outboxId' | 'consumerId' | 'effectKey' | 'correlationId' | 'payload' | 'leaseEpoch' | 'stepId'>): AgentHomeCoordinationAckResult;
/**
 * Record the receiver-side mailbox application under the same immutable
 * delivery identity as the transport ledger.  The JSON file remains the
 * legacy/read surface; this SQLite row is the concurrent-redrive guard.
 */
export declare function recordAgentHomeCoordinationMailboxVisible(homeDir: string, identity: Pick<AgentHomeCoordinationOutboxRow, 'outboxId' | 'consumerId' | 'correlationId' | 'stepId'> & {
    attemptIndex?: number;
    terminal?: boolean;
    mailKind?: 'result' | 'failure-notice';
}): boolean;
/**
 * Reserve the receiver mailbox identity before touching the compatibility
 * JSON file. The partial terminal index is therefore enforced before a
 * duplicate terminal envelope can become visible on disk.
 */
export declare function reserveAgentHomeCoordinationMailbox(homeDir: string, identity: Pick<AgentHomeCoordinationOutboxRow, 'outboxId' | 'consumerId' | 'correlationId' | 'stepId'> & {
    attemptIndex?: number;
    terminal?: boolean;
    mailKind?: 'result' | 'failure-notice';
}): boolean;
/** Extend a live outbox lease without changing its fencing generation. */
export declare function renewAgentHomeCoordinationOutbox(homeDir: string, row: Pick<AgentHomeCoordinationOutboxRow, 'outboxId' | 'consumerId' | 'leaseEpoch'>, leaseMs?: number): boolean;
/**
 * Reserve the application of a delivered return event before touching the
 * main-agent session.  Transport and receiver state share the canonical
 * delivery_ledger identity; the two status columns represent the two
 * independently recoverable phases of one delivery, rather than two keys.
 */
export declare function claimAgentHomeApplication(homeDir: string, consumerId: string, applicationId: string, payload: unknown, leaseMs?: number): AgentHomeApplicationClaim;
/** Mark a receiver application complete only for the lease generation that reserved it. */
export declare function ackAgentHomeApplication(homeDir: string, claim: Pick<Extract<AgentHomeApplicationClaim, {
    status: 'claimed';
}>, 'consumerId' | 'applicationId' | 'outboxId' | 'correlationId' | 'leaseEpoch'>): boolean;
/** Return an in-flight application to the ledger after a pre-run failure. */
export declare function releaseAgentHomeApplication(homeDir: string, claim: Pick<Extract<AgentHomeApplicationClaim, {
    status: 'claimed';
}>, 'consumerId' | 'applicationId' | 'outboxId' | 'correlationId' | 'leaseEpoch'>): boolean;
export declare function releaseAgentHomeCoordinationOutbox(homeDir: string, row: Pick<AgentHomeCoordinationOutboxRow, 'outboxId' | 'consumerId' | 'leaseEpoch'>): boolean;
export interface AgentHomeCoordinationOutboxFailureResult {
    released: boolean;
    deadLettered: boolean;
}
/**
 * Record an external delivery failure under the same fencing epoch as the
 * claim. Rows are requeued until the bounded retry budget is exhausted, then
 * quarantined so a poisoned envelope cannot block the channel forever.
 */
export declare function failAgentHomeCoordinationOutbox(homeDir: string, row: Pick<AgentHomeCoordinationOutboxRow, 'outboxId' | 'consumerId' | 'leaseEpoch'>): AgentHomeCoordinationOutboxFailureResult;
/** Crash-safe cleanup when a channel is deleted. */
export declare function deleteAgentHomeCoordinationChannel(homeDir: string, channelId: string): void;
export type AgentHomeCoordinationTask = AgentHomeChannelTask;
export {};
