import type { Session } from '../session/session-protocol';
/**
 * Model-visible context window of a Session, like Codex's `context_window_id`
 * (`core/src/state/auto_compact_window.rs`). Calls of one window send the same
 * id; a rewrite of the context the model already saw starts the next window.
 * A restored Session starts a new window linked to its persisted predecessor.
 */
export interface ContextWindow {
    /** Window of the latest agent-loop call. */
    id?: string;
    previousId?: string;
    /** A rewrite since that call: the next agent-loop call starts a window. */
    rotationPending?: boolean;
}
type WindowSession = Pick<Session, 'contextWindow'>;
/** Window ids of one model call (`extra_vars`). */
export interface ModelCallContextWindow {
    readonly id: string;
    readonly previousId?: string;
}
/**
 * Called where the context the model already saw is rewritten (compaction,
 * truncation, media replacement, rewind, `/clear`, ...). Idempotent until the
 * next agent-loop call opens the new window.
 */
export declare function rotateContextWindow(session: WindowSession): void;
/**
 * Window ids for the model call in the current async chain. Compaction calls
 * read the context of the window they summarize, so they share that window's
 * ids (a rewrite before the summary starts the window the summary reads).
 * Auxiliary calls do not share the conversation's context, so each one gets
 * its own id.
 */
export declare function resolveModelCallContextWindow(session: WindowSession & Pick<Session, 'agentPurpose' | 'conversationRequestId' | 'meta'>): ModelCallContextWindow;
export {};
//# sourceMappingURL=context-window.d.ts.map