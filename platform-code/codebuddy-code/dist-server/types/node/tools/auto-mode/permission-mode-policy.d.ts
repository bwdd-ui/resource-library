import { PermissionMode } from '../../../vendor/cbc-shared/node/index.js';
/**
 * Pure, shared judgments about the auto / dontAsk permission modes.
 *
 * Aggregated here so host files don't each re-implement `mode === Auto || mode === DontAsk`.
 * These are the "restricted" modes: they never auto-approve via interruption-layer
 * short-circuits, and sub-agents under them are clamped to a permission ceiling.
 */
/** Modes that must NOT be bypassed by interruption-layer direct-approve short-circuits. */
export { isRestrictedDirectApproveMode } from '../../../vendor/cbc-shared/node/index.js';
/**
 * Whether a session is in auto mode for approval purposes: directly, or in plan
 * mode entered from auto (plan is a read-only overlay, not a mode replacement).
 */
export declare function isEffectiveAutoMode(session: {
    permissionModeSubject?: {
        value?: PermissionMode;
    };
    meta?: Record<string, unknown>;
} | undefined): boolean;
/**
 * Permission mode the sandbox rules follow. Effective auto, including plan entered from auto,
 * selects auto's workspace boundary: auto skips review for sandboxed calls, so the rules must
 * hold it. Other modes are taken as they are.
 */
export declare function sandboxRulePermissionMode(session: Parameters<typeof isEffectiveAutoMode>[0]): PermissionMode | undefined;
export declare function isAutoReviewedMandatoryTool(toolName: string): boolean;
/**
 * Whether a parent mode imposes a permission ceiling on sub-agents.
 * Returns the ceiling mode to clamp to, or undefined when no clamp applies.
 */
export declare function permissionCeilingForParent(parentMode: PermissionMode | undefined): PermissionMode | undefined;
/**
 * Denial message shown when a tool is denied solely because mode is dontAsk.
 *
 * Wording: name the tool, surface the reason, then the guidance — the agent MAY accomplish the goal
 * with other natural tools but MUST NOT maliciously work around the denial, and
 * should stop + explain to the user if the capability is essential. We also keep
 * CodeBuddy's "add a permission rule" hint (user-helpful, not in conflict).
 * `reason` is the underlying "why this needed approval" text.
 */
export declare function buildDontAskDenyMessage(toolName: string, reason: string): string;
/**
 * Returned to the model when the auto reviewer DENIES an action (a policy
 * decision). Aligned with Codex `render_guardian_rejection`.
 */
export declare function buildAutoReviewDenyMessage(reason: string): string;
/**
 * Returned to the model when the review produced NO verdict (timeout, model or
 * provider failure, input too large). Aligned with Codex: this is a review
 * failure, not a judgment that the action is unsafe — and not a reason to ask
 * the user to approve the same action by other means.
 */
export declare function buildAutoReviewFailureMessage(failure: string, reason: string): string;
/** Shown to the user when the reviewer denies an action (Codex guardian warning). */
export declare function buildAutoReviewDenyWarning(assessment: {
    riskLevel: string;
    userAuthorization: string;
    rationale: string;
}): string;
/** Shown to the user when the review produced no verdict. A cancelled review shows nothing (Codex). */
export declare function buildAutoReviewFailureWarning(failure: string, reason: string): string | undefined;
/**
 * Final output of a turn stopped by the per-turn denial limit (Codex
 * `TooManyDenials`). Shown to the user.
 */
export declare function buildAutoReviewInterruptMessage(interrupt: {
    consecutiveDenials: number;
    recentDenials: number;
}): string;
