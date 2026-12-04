export type AgentHomeCoordinationConsumerId = 'main-agent' | 'web-ui' | 'desktop';
/** Diagnostic-only delay used by the slow-holder lease-fence probe. */
export declare const AGENT_HOME_COORDINATION_EFFECT_DELAY_ENV = "AGENT_HOME_COORDINATION_EFFECT_DELAY_MS";
/** Lab-only switch used to emulate a worker whose heartbeat has stalled. */
export declare const AGENT_HOME_COORDINATION_DISABLE_HEARTBEAT_ENV = "AGENT_HOME_COORDINATION_DISABLE_HEARTBEAT";
/** Lab-only crash point after the mailbox write but before outbox ack. */
export declare const AGENT_HOME_COORDINATION_EFFECT_FAULT_ENV = "AGENT_HOME_COORDINATION_EFFECT_FAULT";
export interface AgentHomeCoordinationDispatchResult {
    consumerId: AgentHomeCoordinationConsumerId;
    claimed: number;
    acked: number;
    observed: number;
}
/**
 * Real client-side outbox adapter. Web UI and Desktop both consume the same
 * daemon channel, so their durable effects are the channel-changed signal;
 * each consumer still has its own outbox row and ledger key. A dropped signal
 * is harmless because both clients immediately re-read the projection/SSE
 * snapshot, while a process crash leaves the row pending for replay.
 *
 * `main-agent` is different: its durable effect is a bound mailbox write.
 * Keeping it in the same consumer-scoped outbox closes the commit→mail crash
 * window; the old direct report helper remains only for the JSON compatibility
 * path.
 */
export declare function dispatchAgentHomeCoordinationOutbox(homeDir: string, consumerId: AgentHomeCoordinationConsumerId, limit?: number, leaseMs?: number): Promise<AgentHomeCoordinationDispatchResult>;
