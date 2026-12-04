/**
 * The auto review verdict: output schema, tolerant JSON parser and defaults.
 *
 * Aligned with Codex `ext/guardian-reviewer/src/assessment.rs`. The reviewer is
 * asked for strict JSON; a surrounding prose wrapper is accepted so formatting
 * drift fails less noisily. Anything else — no answer, non-JSON, a missing or
 * unknown `outcome`, a field of the wrong type, a repeated field — is a review
 * failure, never a verdict: the host blocks the action and the client may retry,
 * but it does not count as the reviewer denying the action.
 */
export type AutoReviewRiskLevel = 'low' | 'medium' | 'high' | 'critical';
export type AutoReviewUserAuthorization = 'unknown' | 'low' | 'medium' | 'high';
export type AutoReviewOutcome = 'allow' | 'deny';
export interface AutoReviewAssessment {
    outcome: AutoReviewOutcome;
    riskLevel: AutoReviewRiskLevel;
    userAuthorization: AutoReviewUserAuthorization;
    rationale: string;
}
/** The reviewer finished without a usable assessment. Retrying may help. */
export declare class AutoReviewParseError extends Error {
    constructor(message: string);
}
/**
 * Parse the reviewer's final answer, exactly like Codex:
 *
 * - the whole text is tried as JSON first, then the slice from the first `{`
 *   to the last `}` (a thin recovery for prose or a code fence around it);
 * - `outcome` is required and must be `allow` or `deny`;
 * - a field the parser reads may appear once: `JSON.parse` would keep the last
 *   of `{"outcome":"deny","outcome":"allow"}`, Codex's serde struct rejects it;
 * - enum values are exact; `null` counts as absent. A missing `risk_level`
 *   follows the outcome (allow → low, deny → high), a missing
 *   `user_authorization` is `unknown`, a missing or blank `rationale` gets
 *   host wording.
 */
export declare function parseAutoReviewAssessment(text: string | null | undefined): AutoReviewAssessment;
/** JSON schema of the final answer, paired with `AUTO_REVIEW_OUTPUT_CONTRACT`. */
export declare function autoReviewOutputSchema(): Record<string, unknown>;
