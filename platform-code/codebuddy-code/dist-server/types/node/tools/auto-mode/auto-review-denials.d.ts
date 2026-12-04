import type { AgentInputItem, UserMessageItem } from '../../../vendor/cbc-shared/node/index.js';
/** Codex `AUTO_REVIEW_DENIED_ACTION_APPROVAL_DEVELOPER_PREFIX`. */
export declare const AUTO_REVIEW_MANUAL_APPROVAL_PREFIX = "The user has manually approved a specific action that was previously `Rejected`.";
export interface AutoReviewDenial {
    readonly id: string;
    /** One line naming the action. */
    readonly summary: string;
    /** Why the reviewer refused it, or why the review failed. */
    readonly rationale: string;
    /** The action exactly as it was reviewed. */
    readonly action: Record<string, unknown>;
}
/** Keep a denial of this conversation, newest first. */
export declare function recordAutoReviewDenial(session: object, denial: Omit<AutoReviewDenial, 'id'>): void;
export declare function recentAutoReviewDenials(session: object): readonly AutoReviewDenial[];
/** Remove and return a denial: each one can be approved once. */
export declare function takeAutoReviewDenial(session: object, id: string): AutoReviewDenial | undefined;
/**
 * The user's approval of `denial`, as a conversation message. It is hidden from
 * the transcript view (`isMeta`) and does not start a turn (`skipRun`).
 */
export declare function buildAutoReviewApproval(sessionId: string, denial: AutoReviewDenial): UserMessageItem;
export declare function isAutoReviewApproval(item: {
    providerData?: Record<string, any>;
}): boolean;
/**
 * Whether `item` is an approval the user gave in session `sessionId` itself. A
 * copy that reached another conversation does not count.
 */
export declare function isTrustedAutoReviewApproval(item: {
    role?: unknown;
    providerData?: Record<string, any>;
}, sessionId: string | undefined): boolean;
/** Hold an approval given during a run for that run's next model request. */
export declare function queueAutoReviewApproval(session: object, approval: UserMessageItem): void;
/**
 * The oldest held approval, for the model request whose last item is `anchorId`.
 * The run's own state does not carry it, so its later requests restore it there.
 */
export declare function takeQueuedAutoReviewApproval(session: object, anchorId: string): UserMessageItem | undefined;
/** Put the approvals a run was given back after their anchors (the Mods attachment restore, for approvals). */
export declare function restoreAutoReviewApprovals(input: AgentInputItem[], history: readonly AgentInputItem[]): void;
