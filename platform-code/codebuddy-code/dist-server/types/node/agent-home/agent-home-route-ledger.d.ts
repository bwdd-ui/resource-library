/**
 * Durable route ledger. Intake, hand-back, and decisions are written once,
 * and only a successful write authorizes delivery. A failed write throws
 * and leaves the previous ledger in place.
 */
import { type AgentHomeRouteBatch, type AgentHomeRouteItem, type AgentHomeRouteLedger, type AgentHomeRoutePolicy, type AgentHomeRouteTrigger } from './agent-home-route-decision';
export declare function agentHomeRouteLedgerPath(homeDir: string): string;
export declare function readAgentHomeRouteLedger(homeDir: string): Promise<AgentHomeRouteLedger>;
export declare function commitAgentHomeRoute(input: {
    homeDir: string;
    intake?: readonly AgentHomeRouteTrigger[];
    handbacks?: readonly {
        ticketId: string;
        triggerId: string;
        reason: string;
    }[];
    decisions?: readonly AgentHomeRouteItem[];
    now?: number;
    /** Actor performing a later decision. Re-checked against the live directory. */
    actor?: AgentHomeRoutePolicy['actor'];
    /** Current enabled rules. An empty list revokes inferred mandates. */
    rules?: readonly string[];
    acceptMode?: AgentHomeRoutePolicy['acceptMode'];
}): Promise<AgentHomeRouteBatch & {
    intake: Array<'stored' | 'duplicate' | 'filtered'>;
}>;
