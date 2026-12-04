/**
 * Policy gate for a later Agent Home action.
 *
 * The mandate stamped at accept records how the work was admitted. It is not a
 * capability. Attach, dispatch, result, and effect each re-run the route
 * admission predicates against the current channel and directory facts.
 * `policyVersion` is ignored.
 */
import { type AgentHomeRouteActor, type AgentHomeRouteRefusal } from './agent-home-route-intent';
export type AgentHomePolicyAction = 'accept' | 'attach' | 'dispatch' | 'result' | 'effect';
export interface AgentHomePolicyChannel {
    id: string;
    lifecycle?: 'active' | 'paused' | 'draining' | 'archived' | 'purged';
    memberAgentIds: readonly string[];
    leadAgentId?: string;
    generation?: number;
}
/** Admission stamp. `policyVersion` is audit text; it never authorizes a later action. */
export interface AgentHomeMandateStamp {
    strength: 'explicit' | 'inferred';
    policyVersion?: string;
    scope?: string;
    actorId?: string;
    /** Rules that matched an inferred accept. A later action re-checks that they are still enabled. */
    rules?: readonly string[];
    /** Channel generation at accept. A later action fails when the channel has moved. */
    generation?: number;
}
export interface AgentHomePolicyFacts {
    channel?: AgentHomePolicyChannel;
    actor: AgentHomeRouteActor;
    /** Current accept mode. Inferred work continues only while this is `auto`. */
    acceptMode?: 'off' | 'observe' | 'auto';
    /**
     * Currently enabled rule ids. `undefined` means the caller did not change
     * the set. An empty list means the rules were cleared.
     */
    rules?: readonly string[];
    /** Executor a task result must still be. */
    executorAgentId?: string;
    /** Owner recorded on the task. Complete() still lets that owner return the result. */
    ownerId?: string;
    expectedGeneration?: number;
    originSessionId?: string;
    originMainAgentId?: string;
    mainAgentBindingId?: string;
}
export type AgentHomePolicyRefusal = AgentHomeRouteRefusal | 'MANDATE_REVOKED';
/**
 * Re-evaluate a later action. A stored mandate does not skip this.
 * Returns ok only when the current facts still satisfy the admission predicates.
 */
export declare function authorizeAgentHomeContinuation(input: {
    action: AgentHomePolicyAction;
    mandate?: AgentHomeMandateStamp;
    facts: AgentHomePolicyFacts;
}): {
    ok: true;
} | {
    ok: false;
    error: AgentHomePolicyRefusal;
};
