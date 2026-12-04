/**
 * Per-turn rejection breaker.
 *
 * Aligned with Codex `ext/guardian-reviewer/src/circuit_breaker.rs`:
 *
 *  - only POLICY denials count; a review that produced no verdict is recorded
 *    as a non-denial;
 *  - the breaker trips once per turn at 3 consecutive denials or 10 denials in
 *    the last 50 reviews, and the host then ends the turn;
 *  - a turn is identified by an opaque key (the admitted request owner), so the
 *    state never leaks into the next user message.
 *
 * Everything is in memory: after a restart the breaker starts empty.
 */
/** Denials in a row that trip the breaker for one turn. */
export declare const AUTO_REVIEW_MAX_CONSECUTIVE_DENIALS = 3;
/** Denials inside {@link AUTO_REVIEW_DENIAL_WINDOW_SIZE} reviews that trip the breaker for one turn. */
export declare const AUTO_REVIEW_MAX_RECENT_DENIALS = 10;
/** Rolling window of review outcomes that the breaker counts. */
export declare const AUTO_REVIEW_DENIAL_WINDOW_SIZE = 50;
/** Breaker verdict for one recorded policy denial. */
export interface AutoReviewBreakerDecision {
    interrupt: boolean;
    consecutiveDenials: number;
    recentDenials: number;
}
export declare class AutoReviewTracker {
    private readonly turns;
    /** Record one review that produced a policy denial. */
    recordDenial(turnKey: object): AutoReviewBreakerDecision;
    /** Record one review that did not produce a policy denial (an allow or a failure). */
    recordNonDenial(turnKey: object): void;
    private turn;
}
