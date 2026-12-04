import { type ModelRequestRetryPhase, type Session } from '../../vendor/cbc-core/node/index.js';
import type { Model } from '@openai/agents-core';
/** TUI only: cap the exponential base at 64s, then apply the shared ±10% jitter. */
export declare const TUI_CONNECTION_RETRY_MAX_DELAY_MS = 64000;
/**
 * Native TUI main-loop calls only; print, ACP, stream-json, side calls and sub-agents keep the
 * bounded budget. Sub-agents copy the main session's options, so they are excluded explicitly:
 * a background one is out of the user's Esc reach and must not wait forever.
 */
export declare function shouldReconnectUntilCancelled(session: Session | undefined): boolean;
/** Short, single-line cause shown under the reconnect status; never headers or bodies. */
export declare function describeReconnectError(error: unknown): string;
export interface PersistentReconnectDeps {
    retryPhase: ModelRequestRetryPhase;
    log: (message: string) => void;
    random?: () => number;
}
/**
 * Codex-style unbounded reconnect for the native TUI main session.
 *
 * The HTTP adapter hands each pre-header connection failure to this single retry owner,
 * without in-request connection retries. The base grows 1/2/4/8/16/32/64/64s without
 * resetting across requests. Each retry is a brand-new SDK request, so the SDK timeout, the recovery
 * deadline and the first-token clock all restart, and nothing is written to history.
 */
export declare function withPersistentReconnect(model: Model, session: Session, deps: PersistentReconnectDeps): Model;
