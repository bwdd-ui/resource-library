/**
 * Pure Agent Home execution-router contract. Adapters feed it authoritative
 * directory/session snapshots; it returns one deterministic route or a
 * machine-readable refusal without touching transports or UI.
 */
export type AgentHomeRouteIntentKind = 'user_message' | 'channel_message' | 'direct_message' | 'task_dispatch' | 'task_result' | 'system_wake';
export type AgentHomeRouteActor = {
    kind: 'user';
} | {
    kind: 'agent';
    agentId: string;
};
export interface AgentHomeRouteIntent {
    kind: AgentHomeRouteIntentKind;
    channelId?: string;
    targetAgentId?: string;
    targetSessionId?: string;
    originSessionId?: string;
    originMainAgentId?: string;
    mainAgentBindingId?: string;
    expectedGeneration?: number;
}
export interface AgentHomeRouteSession {
    sessionId: string;
    generation: number;
    active: boolean;
    /**
     * Durable ownership captured when a continuable child was created.  The
     * router only needs one of these fields to prove a direct Agent sender
     * owns the target; callers that cannot provide the identity must refuse
     * the route instead of guessing from a mutable agent id.
     */
    parentAgentId?: string;
    parentSessionId?: string;
    continuable?: boolean;
}
export interface AgentHomeRouteSnapshot {
    channel?: {
        id: string;
        lifecycle?: 'active' | 'paused' | 'draining' | 'archived' | 'purged';
        memberAgentIds: readonly string[];
        leadAgentId?: string;
        /** Channel governance revision. Compared only when the intent carries one too. */
        generation?: number;
    };
    sessions: Readonly<Record<string, AgentHomeRouteSession>>;
}
export type AgentHomeRouteRefusal = 'CHANNEL_NOT_FOUND' | 'CHANNEL_NOT_ACTIVE' | 'ACTOR_NOT_MEMBER' | 'LEAD_REQUIRED' | 'TARGET_NOT_FOUND' | 'TARGET_SESSION_INACTIVE' | 'TARGET_SESSION_MISMATCH' | 'ACTOR_SESSION_INACTIVE' | 'TARGET_NOT_OWNED' | 'TARGET_NOT_CONTINUABLE' | 'STALE_GENERATION' | 'RESULT_ACTOR_MISMATCH' | 'ROUTE_INPUT_INVALID';
export type AgentHomeRouteDecision = {
    ok: true;
    route: 'channel' | 'agent' | 'main';
    channelId?: string;
    targetAgentId?: string;
    targetSessionId?: string;
    originMainAgentId?: string;
    mainAgentBindingId?: string;
    generation?: number;
} | {
    ok: false;
    error: AgentHomeRouteRefusal;
    message: string;
};
export declare function resolveAgentHomeRouteIntent(input: {
    actor: AgentHomeRouteActor;
    intent: AgentHomeRouteIntent;
    snapshot: AgentHomeRouteSnapshot;
}): AgentHomeRouteDecision;
