/**
 * Shared colleague-inbox transfer loop.
 *
 * The inbox has one claim/ack/release protocol.  Delivery, wake-broker and
 * the job wake consumer may enter it from different lifecycles, but they must
 * not each grow a subtly different drain loop.  This module is the single
 * execution point for that protocol; callers only provide the destination
 * enqueue operation and any message they already inserted themselves.
 */
/** Diagnostic-only crash point used by the real cross-process drain probe. */
export declare const AGENT_HOME_COLLEAGUE_DRAIN_FAULT_ENV = "AGENT_HOME_COLLEAGUE_DRAIN_FAULT";
type SharedDrainImplementation = typeof drainColleagueInboxToJobInbox;
/**
 * Register the one shared implementation at each production adapter boundary.
 * A duplicated/bundled drain module fails fast instead of silently reviving a
 * fourth private claim/ack loop. The registry is intentionally process-local;
 * cross-process behavior is covered by the OS-process probe.
 */
export declare function assertAgentHomeSharedDrainBinding(caller: string, implementation: SharedDrainImplementation): void;
export interface DrainColleagueInboxInput {
    jobDir: string;
    /** HOME marker to read before the first claim; adapters resolve this once. */
    coordinationHomeDir?: string;
    enqueue: (text: string) => Promise<void>;
    /** Messages already written by the caller and therefore not to duplicate. */
    skipTexts?: readonly string[];
    onError?: (error: unknown, text: string) => void;
}
export interface DrainColleagueInboxResult {
    claimed: number;
    acknowledged: number;
    released: number;
    skipped: number;
}
/**
 * Move all currently claimable colleague messages to the job inbox.
 *
 * A message is acknowledged only after the destination enqueue succeeds.  A
 * failed enqueue releases the claim so a later process can retry it.  The
 * operation is intentionally bounded to the current claim batch; the caller's
 * existing watcher/tick is responsible for another pass when new files arrive.
 */
export declare function drainColleagueInboxToJobInbox(input: DrainColleagueInboxInput): Promise<DrainColleagueInboxResult>;
export {};
