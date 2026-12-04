/**
 * Resolve who is running an SDK trace / agent span from the session in the
 * current async context, so traces stay locatable even when no
 * USER_PROMPT_SUBMIT enrichment binds them (continuations, inbox runs,
 * subagents, auxiliary calls).
 */
import type { TraceAgentIdentity } from './trace-collector-protocol';
export interface TraceAgentSessionLike {
    id?: string;
    storeId?: string;
    agentName?: string;
    agentPurpose?: string;
    conversationRequestId?: string;
    meta?: Record<string, unknown>;
}
export declare function resolveTraceAgentIdentity(session: TraceAgentSessionLike | undefined, jobId?: string): TraceAgentIdentity | undefined;
/** Flat span attributes for agent spans; the Web UI reads them back via the same keys. */
export declare function traceAgentSpanAttributes(identity: TraceAgentIdentity): Record<string, string>;
