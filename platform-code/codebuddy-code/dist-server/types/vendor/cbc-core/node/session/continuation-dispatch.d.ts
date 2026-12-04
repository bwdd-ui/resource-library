import type { AgentInputItem } from '../../../cbc-shared/node/index.js';
import type { Session } from './session-protocol';
export interface SessionContinuationOptions {
    /** Explicit follow-up queues must never inject a user draft into an active model step. */
    waitForIdle?: boolean;
    /** Stable source identity makes durable mailbox redelivery idempotent. */
    deliveryId?: string;
    /** Product policy, evaluated against the current residency at consumption. */
    canDeliver?: (session: Session) => boolean;
    /** Acknowledge the source only after durable input insertion, not admission. */
    onConsumed?: () => void | Promise<unknown>;
    /** Resolve at the consumption boundary (active model step or idle wake-up). Empty input skips the turn. */
    resolveInput?: () => AgentInputItem[];
    /** Batching hint; a session mailbox may combine all deliverable sources at one boundary. */
    coalesceKey?: string;
}
type ContinuationDispatcher = (input: AgentInputItem[], options?: SessionContinuationOptions) => void;
export declare function bindSessionContinuation(session: Session, dispatch: ContinuationDispatcher): void;
export declare function hasSessionContinuationDispatcher(session: Session): boolean;
/** Synchronous admission, not turn completion. A closed owner rejects admission. */
export declare function dispatchSessionContinuation(session: Session, input: AgentInputItem[], options?: SessionContinuationOptions): boolean;
export {};
//# sourceMappingURL=continuation-dispatch.d.ts.map