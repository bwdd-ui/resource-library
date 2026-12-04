import type { AutoReviewAssessment, AutoReviewRiskLevel } from './auto-review-assessment';
import type { AutoReviewFailureReason } from './auto-review-client';
/**
 * Auto mode permission subsystem — public protocol.
 *
 * Auto mode has exactly one approver: an AI reviewer (`auto-review-client`)
 * that judges one exact planned action with a security policy and read-only
 * investigation. Whether the action came from the permission chain, the
 * sandbox's approval channel or a REPL cell, the reviewer sees it complete.
 *
 * All auto-mode-specific logic lives under `tools/auto-mode/`. Host files
 * (tool-permission-service, sandbox approval, tool manager) only depend on the
 * symbols exported here.
 */
/** DI symbol for the auto mode permission service. */
export declare const AutoModePermissionService: unique symbol;
/** One exact action, as the reviewer must see it. */
export interface AutoModePlannedAction {
    /** Tool that would run (`Bash`, `Edit`, `mcp__server__tool`, …). */
    tool: string;
    /** Complete tool input; never projected or truncated. */
    input: unknown;
    /** Canonical shell command, when the action is a shell execution. */
    canonicalCommand?: string;
    /** Working directory the action would run in. */
    cwd?: string;
    /**
     * Why a sandboxed action reached review: running outside the sandbox
     * (`pre-exec`), retrying outside it after the sandbox blocked it
     * (`post-exec`), or a sandbox file / network rule that asks.
     */
    sandboxRequest?: 'pre-exec' | 'post-exec' | 'file-rule' | 'network-rule';
    /** What the sandbox blocked or asks about (paths, hosts, operation). */
    sandboxDetail?: Record<string, unknown>;
    /** The MCP tool called, when the action is an MCP tool call. */
    mcp?: AutoModeMcpAction;
}
/** The approval hints of MCP `ToolAnnotations`, as the server declares them. */
export interface McpApprovalHints {
    readOnlyHint?: boolean;
    destructiveHint?: boolean;
    openWorldHint?: boolean;
}
/**
 * The MCP side of a reviewed call (Codex `McpToolCall`): the server, the
 * server's name for the tool, and its title and approval hints. The title and
 * hints are the server's own, untrusted claims; like the rest of the action
 * they are part of its identity and are never shortened.
 */
export interface AutoModeMcpAction {
    server: string;
    toolName: string;
    title?: string;
    annotations?: McpApprovalHints;
}
/** A review request. */
export interface AutoModePermissionRequest {
    /** Session whose action is reviewed. Defines readable roots and model. */
    session: SessionLike;
    action: AutoModePlannedAction;
    /**
     * The MCP server's description of the called tool. Untrusted evidence shown
     * after the action, shortened and left out first when the prompt does not
     * fit; not part of the action's identity (Codex `GuardianToolDescriptions`).
     */
    toolDescription?: string;
    /** Abort signal tied to the host run; the review must not outlive it. */
    signal?: AbortSignal;
    /** User `permissions.deny` rules, so the reviewer catches circumvention. */
    denyRules?: readonly string[];
    /** Whether this session runs behind an OS sandbox. */
    sandboxed: boolean;
    /**
     * True when the action is reviewed while another tool call is running (a
     * sandbox escalation, a call inside a REPL cell). The host cannot end the
     * run at this point, so a tripped breaker is left pending and the tool
     * manager ends the run once the running tool returns
     * ({@link AutoModePermissionService.takePendingInterrupt}).
     */
    duringToolExecution?: boolean;
}
/**
 * Structural subset of `Session` the auto-mode service needs. Kept local so the
 * protocol does not depend on the agent runtime's full Session type.
 */
export interface SessionLike {
    id: string;
    history: readonly unknown[];
    options?: {
        cwd?: string;
        outputFormat?: string;
    };
    meta?: Record<string, unknown>;
}
/** Reviewer verdict for one action. */
export type AutoModeReviewResult = {
    behavior: 'allow';
    assessment: AutoReviewAssessment;
} | {
    behavior: 'deny';
    /** The reviewer's rationale. */
    reason: string;
    riskLevel: AutoReviewRiskLevel;
    /** Message for the model: the rationale and the no-workaround instructions. */
    message: string;
    /** Shown to the user (Codex warning): the verdict, its risk and authorization, and the rationale. */
    warning?: string;
    /**
     * Set when this denial reached the turn's denial limit and the review was
     * not made during a tool call: the host must end the run now, with this
     * text as its final output.
     */
    interruptMessage?: string;
} | {
    behavior: 'failed';
    /** Why no verdict was produced. Never a policy decision. */
    failure: AutoReviewFailureReason;
    reason: string;
    /** Message for the model. */
    message: string;
    /** Shown to the user; none for a cancelled review. */
    warning?: string;
};
/** Availability of auto mode for the current session/environment. */
export interface AutoModeAvailability {
    available: boolean;
    reason?: 'disabledBySettings';
    message?: string;
}
/**
 * Auto mode permission service — the single entry point host code depends on.
 */
export interface AutoModePermissionService {
    /** Gate: may this session use auto mode right now? */
    isAutoModeAvailable(): Promise<AutoModeAvailability>;
    /**
     * Whether `defaultMode: auto` may be granted by the settings sources present.
     * Auto is privileged: only user / CLI scopes may grant it; project and
     * project-local are ignored (anti repo self-grant).
     */
    isSettingsAutoGrantAllowed(): Promise<boolean>;
    /** Review one exact action. Always resolves; failures are reported, not thrown. */
    review(request: AutoModePermissionRequest): Promise<AutoModeReviewResult>;
    /**
     * The run-ending message left by a review made during a tool call, if the
     * breaker tripped. Returned once; the tool manager calls this after a tool
     * returns and ends the run with it.
     */
    takePendingInterrupt(session: SessionLike): string | undefined;
}
