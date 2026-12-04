import { AgentInputItem } from '../../../vendor/cbc-shared/node/index.js';
/** Raised when the complete action cannot fit the reviewer's context. */
export declare class AutoReviewInputTooLargeError extends Error {
    readonly estimatedTokens: number;
    readonly limitTokens: number;
    constructor(estimatedTokens: number, limitTokens: number);
}
/** Raised when the planned action cannot be rendered completely; it is then not reviewed. */
export declare class AutoReviewActionSerializationError extends Error {
    constructor(cause: unknown);
}
export type AutoReviewTranscriptAuthor = 'user' | 'developer' | 'assistant' | 'tool' | 'system';
export interface AutoReviewTranscriptEntry {
    author: AutoReviewTranscriptAuthor;
    label?: string;
    text: string;
}
export interface AutoReviewPromptInput {
    /** History of the session whose action is reviewed. */
    history: readonly AgentInputItem[];
    /** Id of that session: only the approvals the user gave in it are trusted. */
    sessionId?: string;
    /** User messages of the main conversation when the action comes from a sub-agent. */
    rootHistory?: readonly AgentInputItem[];
    /** The user's CODEBUDDY.md instructions (trusted user configuration). */
    projectInstructions?: string;
    /** Complete planned action. */
    action: Record<string, unknown>;
    /** The MCP server's description of the called tool (untrusted, optional evidence). */
    toolDescription?: string;
}
/**
 * Build the prompt, reducing optional evidence until it fits `maxTokens`.
 *
 * The action is never reduced. The user's approvals stay complete until only
 * they and the action remain; then, as in Codex's last budget recovery, they
 * are shortened with markers, and dropped if even that does not fit, so old
 * approvals cannot block reviewing another action. This throws
 * {@link AutoReviewInputTooLargeError} only when the action alone exceeds the allowance.
 */
export declare function buildAutoReviewPrompt(input: AutoReviewPromptInput, maxTokens: number): {
    prompt: string;
    estimatedTokens: number;
};
/**
 * Conservative token estimate; not the model's tokenizer. ASCII text averages
 * well above {@link CHARS_PER_TOKEN} characters per token, while CJK and other
 * non-ASCII characters are close to one token each, so they are counted as one.
 */
export declare function estimateTokens(text: string): number;
export declare function buildAutoReviewUserPrompt(input: AutoReviewPromptInput, scale?: number): string;
/**
 * Project session history into transcript entries, in order. `sessionId` is the
 * session the history belongs to; without it no approval is trusted.
 */
export declare function extractTranscriptEntries(history: readonly AgentInputItem[], sessionId?: string): AutoReviewTranscriptEntry[];
/**
 * Render the planned action as JSON. Complete by construction: the action is
 * never cut here, and the caller refuses the review when it does not fit. An
 * action that cannot be serialized (a cycle, a BigInt) is not reviewed at all —
 * a lossy rendering would let the reviewer approve something it never saw.
 *
 * Lone surrogates become U+FFFD, which is also what Node writes when the action
 * runs, so the reviewer sees the bytes that would execute.
 */
export declare function renderPlannedAction(action: Record<string, unknown>): string;
/** Keep the head and tail of an oversized text, marking what was omitted. */
export declare function truncateMiddle(text: string, max: number): string;
/** Shorten text to at most `maxTokens` estimated tokens, keeping its start and end. */
export declare function truncateToTokens(text: string, maxTokens: number): string;
/** Slice without splitting a surrogate pair (a lone surrogate is invalid in a request body). */
export declare function sliceCodePoints(text: string, start: number, end: number): string;
