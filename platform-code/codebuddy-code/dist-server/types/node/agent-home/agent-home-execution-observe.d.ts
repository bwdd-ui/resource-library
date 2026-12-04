/**
 * Observe-mode execution chain. It records WorkIntent, CapabilityGrant,
 * EffectPlan, and ExecutionAttempt beside the existing route. It does not
 * replace routing. A repeated effect key or a stale generation does not get
 * a second delivery.
 */
export interface WorkIntent {
    idempotencyKey: string;
    kind: 'user_message' | 'channel_message' | 'system_wake' | 'task_dispatch' | 'task_result';
    channelId?: string;
    actorId: string;
    generation?: number;
    /** Message id, wake key, or task id this execution is about. */
    ticketId?: string;
    /** Ticket that handed this work back. Absent means there is no hand-back. */
    handbackTicketId?: string;
    /** Job id or teammate id that owns the work. */
    assignmentId?: string;
    /** Review or completion evidence that this execution actually carried. */
    evidenceId?: string;
}
export interface CapabilityGrant {
    actorId: string;
    capabilities: readonly string[];
    generation?: number;
}
export interface EffectPlan {
    effectId: string;
    idempotencyKey: string;
    /** Observe mode plans the effect; the existing adapter performs it once. */
    irreversible: false;
}
export interface ExecutionAttempt {
    attemptId: string;
    workIntentId: string;
    effectId: string;
    generation?: number;
    status: 'observed' | 'accepted' | 'released' | 'replayed' | 'refused';
    refusal?: 'CHANNEL_NOT_ACTIVE' | 'STALE_GENERATION' | 'CAPABILITY_DENIED' | 'ROUTE_INPUT_INVALID';
    /** Route refusal that did not fit the three delivery gates. */
    routeError?: string;
    ownerId: string;
    /** Channel lane used to fence a newer generation. Older journals stored this in handbackId. */
    channelId?: string;
    /** Ticket that handed the trigger back. This is not the channel id. */
    handbackId?: string;
    reviewId?: string;
    deliveryId?: string;
    ticketId?: string;
    assignmentId?: string;
    evidenceId?: string;
    /** In-progress reservation. A newer record for the same effect replaces it. */
    reservedUntil?: number;
}
export declare const OBSERVED_EXECUTION_RESERVE_MS = 30000;
export declare function withObservedJournalAdmission<T>(homeDir: string, operation: () => Promise<T> | T): Promise<T>;
export declare function decideObservedExecution(input: {
    prior: readonly ExecutionAttempt[];
    intent: WorkIntent;
    lifecycle?: string;
    capabilities?: readonly string[];
    now?: number;
}): {
    deliver: boolean;
    attempt: ExecutionAttempt;
    plan: EffectPlan;
    grant: CapabilityGrant;
};
export interface ExecutionLink {
    ticketId?: string;
    assignmentId?: string;
    evidenceId?: string;
}
export interface ObservedExecutionRecord {
    intent: WorkIntent;
    plan: EffectPlan;
    grant: CapabilityGrant;
    attempt: ExecutionAttempt;
    /** One entry per real ticket this execution created or advanced. */
    links?: ExecutionLink[];
}
export interface ExecutionChainLink extends ExecutionLink {
    attemptId: string;
    effectId: string;
}
export declare function traceObservedExecution(records: readonly ObservedExecutionRecord[], effectId?: string): ExecutionChainLink[];
export declare function readObservedRecords(homeDir: string): Promise<ObservedExecutionRecord[]>;
export declare function readObservedAttempts(homeDir: string): Promise<ExecutionAttempt[]>;
export declare function appendObservedRecord(homeDir: string, record: ObservedExecutionRecord): Promise<void>;
export declare function commitObservedExecution(homeDir: string, attempt: ExecutionAttempt, intent: WorkIntent, plan: EffectPlan, grant: CapabilityGrant, links?: readonly ExecutionLink[]): Promise<void>;
export declare function releaseObservedExecution(homeDir: string, attempt: ExecutionAttempt, intent: WorkIntent, plan: EffectPlan, grant: CapabilityGrant, links?: readonly ExecutionLink[]): Promise<void>;
export declare function observeAgentHomeExecution(input: {
    homeDir: string;
    intent: WorkIntent;
    lifecycle?: string;
    capabilities?: readonly string[];
}): Promise<{
    deliver: boolean;
    attempt: ExecutionAttempt;
}>;
