/**
 * Observe-mode execution router. It asks the existing route resolver, then
 * records a reversible effect plan. It does not replace wake, task, or outbox
 * adapters. A route that is not authorized does not get a delivery.
 */
import { type CapabilityGrant, type EffectPlan, type ExecutionAttempt, type WorkIntent } from './agent-home-execution-observe';
import { type AgentHomeMandateStamp, type AgentHomePolicyFacts } from './agent-home-policy';
import { type AgentHomeRouteActor, type AgentHomeRouteDecision, type AgentHomeRouteIntent, type AgentHomeRouteSnapshot } from './agent-home-route-intent';
export type RouteIntent = AgentHomeRouteIntent;
export interface ExecutionTarget {
    kind: 'channel' | 'agent' | 'main' | 'unreachable';
    channelId?: string;
    agentId?: string;
    sessionId?: string;
}
export interface PlannedAgentHomeExecution {
    deliver: boolean;
    route: AgentHomeRouteDecision;
    target: ExecutionTarget;
    grant: CapabilityGrant;
    plan: EffectPlan;
    attempt: ExecutionAttempt;
    work: WorkIntent;
}
export declare function planAgentHomeExecution(input: {
    actor: AgentHomeRouteActor;
    routeIntent: AgentHomeRouteIntent;
    snapshot: AgentHomeRouteSnapshot;
    work: WorkIntent;
    capabilities?: readonly string[];
    prior?: readonly ExecutionAttempt[];
    reviewId?: string;
    now?: number;
    /**
     * Stored admission to re-check. When present, dispatch/result/effect run
     * the policy gate again. A policyVersion on the mandate does not authorize delivery.
     */
    policy?: {
        mandate?: AgentHomeMandateStamp;
        acceptMode?: AgentHomePolicyFacts['acceptMode'];
        rules?: readonly string[];
        executorAgentId?: string;
        ownerId?: string;
    };
}): PlannedAgentHomeExecution;
export declare function reserveAgentHomeExecution(input: {
    homeDir: string;
    actor: AgentHomeRouteActor;
    routeIntent: AgentHomeRouteIntent;
    snapshot: AgentHomeRouteSnapshot;
    work: WorkIntent;
    capabilities?: readonly string[];
    reviewId?: string;
    now?: number;
    policy?: Parameters<typeof planAgentHomeExecution>[0]['policy'];
}): Promise<PlannedAgentHomeExecution>;
