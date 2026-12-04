import { type Session } from '../../vendor/cbc-core/node/index.js';
import type { Attributes, Span } from '@genie/telemetry';
import type { SandboxApprovalDecision, SandboxApprovalRequest } from '../permission/sandbox-orchestrator-protocol';
import type { ShellResult } from '../shell/shell-protocol';
type SandboxPhase = 'policy' | 'run' | 'attribution' | 'native_run' | 'native_rerun';
type TraceSession = Pick<Session, '_galileoViewSpanContexts'>;
export declare class SandboxToolTrace {
    private readonly session;
    private readonly callId;
    readonly span: Span;
    private readonly toolSpan;
    private phase?;
    private approvalAttributes?;
    private attempt;
    private closed;
    private closeWaiting?;
    constructor(session: TraceSession, callId: string, span: Span, toolSpan: Span);
    setAttributes(values: Attributes): void;
    beginPhase(name: SandboxPhase): void;
    endPhase(error?: unknown, result?: ShellResult): void;
    executionResult(result: ShellResult): void;
    finishChecks(): void;
    startApproval(request: SandboxApprovalRequest): void;
    endApproval(decision?: SandboxApprovalDecision): void;
    get approval(): {
        parent: Span;
        attributes: Attributes;
    } | undefined;
    bindWaiting(callId: string, close: (error: Error) => void): void;
    finish(error?: unknown): void;
}
export declare function startSandboxToolTrace(session: TraceSession, callId: string | undefined, toolName: string | undefined): SandboxToolTrace | undefined;
export declare function bindSandboxApprovalWait(parent: Span, callId: string, close: (error: Error) => void): void;
export declare function getSandboxApprovalTrace(session: TraceSession | undefined | null, callId: string | undefined): {
    parent: Span;
    attributes: Attributes;
} | undefined;
export declare function recordSandboxExecutionResult(session: TraceSession, callId: string | undefined, result: ShellResult): void;
export declare function finishSandboxToolTraces(session: TraceSession, callId?: string, error?: unknown): void;
export {};
