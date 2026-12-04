import type { RunToolApprovalItem } from '../../../cbc-shared/node/index.js';
import type { Session } from './session-protocol';
type ApprovalSession = Pick<Session, 'preToolUseHookResults'>;
/** The call's arguments as the model sent them; `{}` for a call without (or with unparsable) arguments. */
export declare function readModelApprovalInput(item: RunToolApprovalItem): Record<string, unknown>;
/**
 * The input a pending approval is for: the model's arguments with a PreToolUse rewrite
 * the permission check cached for this call applied, the same way the executor applies it
 * (#167309).
 *
 * The approval item itself keeps the model's arguments: they are the call's identity
 * for the SDK (the approval binding and the history), and the executor still applies the
 * cached rewrite. An MCP call runs with the rewrite as is; a built-in tool merges it in.
 */
export declare function resolveApprovalInput(session: ApprovalSession | undefined, item: RunToolApprovalItem): Record<string, unknown>;
/**
 * {@link resolveApprovalInput} as a JSON string, the shape approval surfaces read from
 * `rawItem.arguments`. Returns the model's own string when no rewrite applies, so the
 * display of an unrewritten call is byte-for-byte unchanged.
 */
export declare function resolveApprovalArguments(session: ApprovalSession | undefined, item: RunToolApprovalItem): string;
export {};
//# sourceMappingURL=approval-input.d.ts.map