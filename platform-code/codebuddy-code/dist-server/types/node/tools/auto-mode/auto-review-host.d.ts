import { type Session } from '../../../vendor/cbc-core/node/index.js';
import { type FunctionCallItem } from '../../../vendor/cbc-shared/node/index.js';
import type { Logger } from '@genie/telemetry';
import type { SandboxApprovalDecision, SandboxApprovalRequest } from '../../permission/sandbox-orchestrator-protocol';
/**
 * Host adapters that hand sandbox approval requests to the auto reviewer.
 *
 * With a sandbox, actions that stay inside it run without review; what leaves
 * it — running unsandboxed, retrying after the sandbox blocked something, or
 * touching a path / host a sandbox rule asks about — is reviewed here, by the
 * same reviewer as the permission chain (Codex: sandbox escalations go to the
 * guardian). These reviews happen while the tool runs, so a tripped denial
 * limit is delivered by the tool manager once the tool returns.
 */
/**
 * For a session in auto mode: whether its sandbox approvals still go to the
 * reviewer. When settings disable auto mode (`disableAutoMode`) the session
 * leaves it, as the permission service does, and the caller asks the user as
 * in default mode.
 */
export declare function staysInAutoMode(session: Session, logger: Logger): Promise<boolean>;
/** The user's deny rules, handed to the reviewer so it catches circumvention through other tools. */
export declare function autoReviewDenyRules(session: Session): string[];
/**
 * Review a sandboxed shell command's request to leave the sandbox. Allow is
 * once-only — a reviewer approval is never stored as a session grant.
 */
export declare function reviewSandboxShellApproval(params: {
    request: SandboxApprovalRequest;
    session: Session;
    toolName: string;
    toolCall?: FunctionCallItem;
    signal?: AbortSignal;
    logger: Logger;
}): Promise<SandboxApprovalDecision>;
/** Review a tool's access to a path or host that a sandbox rule asks about. */
export declare function reviewSandboxRuleApproval(params: {
    session: Session;
    toolName: string;
    target: string;
    operation: 'read' | 'write';
    kind: 'file-rule' | 'network-rule';
    detail?: Record<string, unknown>;
    toolCall?: FunctionCallItem;
    logger: Logger;
}): Promise<{
    allowed: boolean;
    message?: string;
}>;
/**
 * Review one call a REPL cell makes to a host bridge (`@wb/*`). Auto mode lets
 * the cell run without review and approves each of its effects on its own,
 * bridge calls included; the host runs them outside the sandbox.
 */
export declare function reviewReplBridgeCall(params: {
    session: Session;
    specifier: string;
    method: string;
    args: unknown[];
    callId?: string;
    signal?: AbortSignal;
    logger: Logger;
}): Promise<{
    allowed: boolean;
    message?: string;
}>;
