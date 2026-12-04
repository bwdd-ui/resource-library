import type { Session } from '../../vendor/cbc-core/node/index.js';
import type { RunContext, ToolExecuteArgument } from '../../vendor/cbc-shared/node/index.js';
import { BaseTool } from './base-tool';
/**
 * File-writing tools whose permission decision is delegated to the sandbox
 * write-rule guard whenever the sandbox path is active. Auto mode still applies
 * the user's deny and explicit ask rules there first.
 *
 * The legacy permission service remains the fallback when sandbox execution is
 * disabled or unavailable. ToolManager still executes PreToolUse hooks on the
 * cache-miss path before SandboxWriteRuleGuard runs.
 */
export declare abstract class SandboxPermissionFileTool extends BaseTool {
    /**
     * Writes through the sandbox write-rule guard when the sandbox path is active;
     * in auto mode only while the sandbox holds auto's boundary (SandboxPathOptions.autoMode).
     */
    runsOnSandboxPath(runContext: RunContext<Session>, input: unknown, callId?: string): Promise<boolean>;
    needsApproval: (runContext: RunContext<Session>, input: ToolExecuteArgument<any>, callId?: string) => Promise<boolean>;
}
