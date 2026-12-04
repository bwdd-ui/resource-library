import { Session } from '../../../vendor/cbc-core/node/index.js';
import { PermissionMode, RunContext, ToolArg, ToolExecuteArgument } from '../../../vendor/cbc-shared/node/index.js';
import { SettingsManager } from '../../settings';
import { BaseTool } from '../base-tool';
import { ToolPermissionStrategy } from '../tool-protocol';
/** Whether auto mode runs this tool without review, whatever the rules say. */
export declare function isAutoModeSafeTool(name: string): boolean;
/**
 * Auto permission strategy — deterministic fast paths only.
 *
 * 1. safe tool allowlist and read-type tools: allowed (reads are not gated by
 *    path, matching Codex's read-everywhere sandbox policy);
 * 2. edits inside the workspace and other trusted directories: allowed;
 * 3. everything else — shell commands, edits outside the workspace, unknown and
 *    MCP tools — returns `ask`, which the permission service's unified outlet
 *    hands to the auto reviewer. The review call deliberately lives outside the
 *    strategy so the permission chain stays synchronous and testable.
 */
export declare class ToolPermissionAutoStrategy implements ToolPermissionStrategy {
    mode: PermissionMode;
    protected readonly settingsManager: SettingsManager;
    needApproval(tool: BaseTool, runContext: RunContext<Session>, _input: ToolExecuteArgument<any>, checkArgs: ToolArg[]): Promise<boolean>;
}
