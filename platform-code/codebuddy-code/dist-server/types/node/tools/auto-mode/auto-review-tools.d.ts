import type { Session } from '../../../vendor/cbc-core/node/index.js';
import type { Tool } from '@openai/agents';
/**
 * Read-only investigation tools for the auto reviewer (Codex lets its reviewer
 * run read-only checks before deciding).
 *
 * These are plain SDK function tools: they never enter the permission chain,
 * hooks or the sandbox approval flow, so the reviewer can never prompt the user
 * and never gains a write or network capability. Every call re-checks that the
 * canonical path stays inside the caller session's trusted directories
 * (workspace, `--add-dir`, `trustedDirectories`) — the same roots the Read
 * tool may use — and that the user's deny rules for the tool it stands in for
 * (Read, Glob, Grep; `Read(...)` rules cover all three) do not match it. The
 * reads open the checked path with `O_NOFOLLOW` and validate the opened object.
 * Content searches pass that same descriptor to ripgrep; it never reopens the
 * pathname after authorization.
 */
export declare const AUTO_REVIEW_TOOL_NAMES: readonly ["read_file", "list_files", "search_files"];
type FunctionTool = Extract<Tool, {
    type: 'function';
}>;
export interface AutoReviewToolContext {
    /** The session whose action is reviewed; defines the readable roots. */
    session: Session;
    signal?: AbortSignal;
    /** Limits how much of the deadline one reviewer run can spend investigating. */
    maxCalls?: number;
    /**
     * Estimated tokens all tool results of one reviewer run may add to its
     * context; the client reserves this much of the input window.
     */
    maxOutputTokens?: number;
}
/** Tool calls one reviewer run may make before it must answer. */
export declare const AUTO_REVIEW_MAX_TOOL_CALLS = 12;
export declare function createAutoReviewTools(context: AutoReviewToolContext): Promise<FunctionTool[]>;
export {};
