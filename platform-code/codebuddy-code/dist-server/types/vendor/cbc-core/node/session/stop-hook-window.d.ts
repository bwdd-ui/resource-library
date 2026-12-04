import type { AgentInputItem } from '../../../cbc-shared/node/index.js';
import type { Session } from './session-protocol';
/**
 * The Stop hooks of a finished turn are executing.
 *
 * The run state is already idle (AGENT_ENDED) while the turn itself has not settled: its
 * prompt is still in flight and a hook may still continue it. A host action arriving here
 * (e.g. resuming a goal) can continue this turn instead of queueing a separate one behind
 * it, which on a resident host races the client's own queued prompts at the turn boundary.
 */
export interface StopHookContinuationRequest {
    readonly message: AgentInputItem;
    /** Checked when the window closes; false drops the request silently (e.g. the goal was paused). */
    readonly stillWanted?: () => boolean;
    /**
     * The request was not adopted. `superseded`: the turn continues anyway (a hook already continues
     * it, or a later request replaced this one). `not-continuable`: the turn ends (aborted, not
     * completed, a hook prevented continuation, hooks failed) — the owner admits its own turn.
     */
    readonly onDiscarded?: (reason: StopHookContinuationDiscardReason) => void;
}
export type StopHookContinuationDiscardReason = 'superseded' | 'not-continuable';
export declare function isStopHookWindowOpen(session: Session): boolean;
/**
 * Ask the turn whose Stop hooks are executing to continue with `request.message`.
 * False when no window is open; the caller then admits its own turn. A later request
 * replaces an earlier one (the earlier one is discarded).
 */
export declare function requestStopHookContinuation(session: Session, request: StopHookContinuationRequest): boolean;
export interface StopHookWindowHandle {
    /** Close the window and take the request that is still wanted. Idempotent. */
    close(): StopHookContinuationRequest | undefined;
}
/** @internal Opened by SessionHookManager around Stop hook execution. */
export declare function openStopHookWindow(session: Session): StopHookWindowHandle;
//# sourceMappingURL=stop-hook-window.d.ts.map