import type { Agent, AgentInputItem, FunctionCallItem, RawModelProvider } from '../../../cbc-shared/node/index.js';
import type { Session } from '../session/session-protocol';
import type { AgentRunInterceptor } from './agent-protocol';
import type { ToolCallLoopHit, ToolCallLoopRecentCall } from './tool-call-loop-pattern';
export declare const AgentRuntimeResolver: unique symbol;
export interface AgentRuntimeResolver {
    resolveAgentForSession(session?: Session): Promise<Agent>;
}
export declare const AgentPluginRefresh: unique symbol;
export interface AgentPluginRefresh {
    waitForRefreshSettled(): Promise<void>;
    waitForComposePluginsReady(): Promise<void>;
}
export declare const AgentRunObserver: unique symbol;
export type AgentRunStage = 'resolve-agent' | 'authentication' | 'runner-initialization' | 'plugin-runtime-join' | 'interceptor' | 'tool-refresh' | 'runner-tool-collection' | 'runner-system-prompt' | 'runner-model-input-filter';
export type AgentRunEvent = 'runner-dispatch';
export type AgentRunStageStatus = 'ok' | 'error' | 'aborted' | 'blocked' | 'skipped' | 'timeout';
export interface AgentRunObservationData {
    requestId?: string;
    requestIdMayChange?: boolean;
    deferStart?: boolean;
    otelAlreadyObserved?: boolean;
    emitOtel?: boolean;
    attributes?: Record<string, unknown>;
}
export interface AgentRunObserver {
    /** label 标明是谁占住了 job 回收闸（如 run-pipeline），泄漏时日志能指认来源 */
    enterJobActivity(label?: string): () => void;
    resolveInterceptorName(interceptor: AgentRunInterceptor): string;
    markStart(phase: string, label?: string): void;
    markEnd(phase: string): void;
    begin(phase: string, label: string): unknown;
    end(span: unknown, status?: 'error'): void;
    isRunStageEnabled?(stage: AgentRunStage): boolean;
    beginRunStage?(session: Session, stage: AgentRunStage, data?: AgentRunObservationData): unknown;
    endRunStage?(stage: unknown, status?: AgentRunStageStatus, data?: AgentRunObservationData): void;
    recordRunEvent?(session: Session, event: AgentRunEvent, data?: AgentRunObservationData): void;
    /** SDK 单个工具结束后的只读通知；不等待整批结果入库。 */
    observeToolEnd?(session: Session, toolCall: FunctionCallItem, result: string): void | Promise<void>;
}
export declare const AgentToolRuntime: unique symbol;
export interface AgentToolRuntime {
    rewriteArguments(argumentsText: string): unknown;
    enterToolCall(callId: string, toolName: string, sessionId?: string): void;
    leaveToolCall(callId: string): void;
    /** Host-authored control for a tool whose public output cannot carry internal metadata. */
    takePolicyDeniedTerminal?(context: object, callId: string): {
        reason: 'policy-denied';
        finalOutput: string;
    } | undefined;
    isPolicyDeniedResult(output: unknown): output is {
        terminal: {
            reason: 'policy-denied';
            finalOutput: string;
        };
    };
}
export declare const AgentQueueOutput: unique symbol;
export interface AgentQueueOutput {
    broadcastMessageQueueUpdate(sessionId: string, queueData: Record<string, unknown>): Promise<void>;
    broadcastUserMessage(sessionId: string, text: string, excludeConnectionId: string, images: undefined, tracking: {
        requestId: string;
        messageRequestId?: string;
        userEntryId?: string;
        conversationRequestId?: string;
    }, session: Session, timestamp: undefined, clientMeta?: unknown): Promise<void>;
}
export declare const AgentRunSettings: unique symbol;
export interface AgentRunSettingsValues {
    autoCompactWindow?: number;
    autoCompactEnabled?: boolean;
    /** bg 长会话线性增长压缩触发线（token）；缺省走 env CODEBUDDY_BG_LINEAR_COMPACT_TOKENS / 30 万。 */
    bgJobWorkerLinearCompactTokens?: number;
}
export interface AgentRunSettings {
    get<K extends keyof AgentRunSettingsValues>(key: K): Promise<AgentRunSettingsValues[K]>;
}
export declare const RunnerModelProvider: unique symbol;
export interface RunnerModelProvider extends RawModelProvider {
    /** Host projects persisted input content into provider-supported model content. */
    projectInput?(input: AgentInputItem[]): AgentInputItem[] | Promise<AgentInputItem[]>;
}
/** Optional host attachment generated before each model step, including tool continuations. */
export declare const ModelStepAttachmentProvider: unique symbol;
export interface ModelStepAttachmentProvider {
    /** Reinsert persisted attachments into SDK continuations, which omit filter-added items. */
    restoreAttachments?(input: AgentInputItem[], session: Session): void;
    getAttachment(input: AgentInputItem[], session: Session, availableToolNames: readonly string[], agentName?: string): Promise<AgentInputItem | undefined>;
}
export interface ToolCallLoopEvidence extends ToolCallLoopHit {
    toolName: string;
    /**
     * jev 复核给出的「是循环」概率，范围 [0,1]。
     * 跑过复核的 `suspected` / `jev_dismissed` / `continue` / `detected` 带上，供离线标定阈值。
     * `auto_continue` 不复核，不带。
     */
    judgeProbability?: number;
}
export type ToolCallLoopEventKind = 'suspected' | 'continue' | 'auto_continue' | 'jev_dismissed' | 'detected';
export type { ToolCallLoopRecentCall } from './tool-call-loop-pattern';
/** jev 复核结论。`isLoop === false` 时闸门静默放行；调用方拿不到结论时回落弹窗。 */
export interface ToolCallLoopJudgeVerdict {
    isLoop: boolean;
    /** 陈述「这是循环」为真的概率，[0,1]。 */
    probability: number;
}
/**
 * 规则命中后的二次判定。由宿主注入；cbc-core 不依赖具体模型客户端。
 * 返回 `undefined` 表示这次判不了（未装配、关闭、熔断、超时、响应不可用），闸门必须回落弹窗。
 */
export declare const ToolCallLoopJudge: unique symbol;
export interface ToolCallLoopJudge {
    judge(session: Session, evidence: ToolCallLoopEvidence, recentCalls: readonly ToolCallLoopRecentCall[], signal: AbortSignal): Promise<ToolCallLoopJudgeVerdict | undefined>;
}
export declare const AgentLoopTelemetry: unique symbol;
export interface AgentLoopTelemetry {
    reportUserTaskFailedCreditRefund(session: Session, reason: 'loop_detected'): Promise<void>;
    reportToolCallLoopEvent(kind: ToolCallLoopEventKind, session: Session, evidence: ToolCallLoopEvidence): Promise<void>;
}
export interface AgentLoopCancellation {
    cancel(request: {
        sessionId: string;
        _meta: Record<string, string>;
    }): Promise<unknown>;
}
export declare const AgentLoopInteraction: unique symbol;
export interface AgentLoopInteraction {
    isEnabled(): boolean;
    getCancellationForSession(session: Session): AgentLoopCancellation | undefined;
    readonly cancelReasonKey: string;
    readonly cancelledReason: string;
    readonly interceptType: string;
}
//# sourceMappingURL=agent-runtime-protocol.d.ts.map