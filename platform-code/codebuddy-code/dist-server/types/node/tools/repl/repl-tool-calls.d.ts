import { type ReplContainerMetadata, type ReplPresentation, type ReplPresentationCall, type ReplPresentationJsonValue, type ReplSubagentIdentity } from '@genie/agent-client-protocol';
import type { ReplToolCallsDisplay } from '../tool-protocol';
import { type ReplToolFailureSummary } from './repl-protocol';
export interface PendingReplToolCall {
    record: ReplPresentationCall;
    arguments?: string;
    argumentsBytes?: number;
    /** 已安全化的目标路径，不受完整参数展示预算影响。 */
    filePath?: string;
    /** TUI only: the auto reviewer's denial as shown to the user. */
    autoReviewWarning?: string;
    retained: boolean;
    initialSent?: boolean;
    initialRetried?: boolean;
}
/** 单次 cell 的展示事实所有者；持久数组有界，实时起止随实际调用闭包收口。 */
export declare class ReplToolCallRecorder {
    private readonly onChange?;
    private readonly calls;
    private argumentBytes;
    private outputBytes;
    private sequence;
    private omitted;
    private failureCount;
    private readonly failures;
    private closed;
    private containerStatus;
    private containerError?;
    private terminationReason?;
    private cancelled;
    private readonly containerToolCallId?;
    constructor(containerToolCallId?: string, onChange?: ((call: ReplPresentationCall, initial: boolean) => boolean | void) | undefined);
    begin(toolCallId: string, name: string, params: unknown): PendingReplToolCall | undefined;
    setInput(pending: PendingReplToolCall | undefined, params: unknown, subagentIdentity?: ReplSubagentIdentity): void;
    start(pending: PendingReplToolCall | undefined): void;
    finish(pending: PendingReplToolCall | undefined, error?: string, display?: {
        rawOutput?: ReplPresentationJsonValue;
        rawResponse?: ReplPresentationJsonValue;
        toolMetaData?: ReplPresentationCall['toolMetaData'];
        subAgent?: ReplPresentationCall['subAgent'];
    }, autoReviewWarning?: string): void;
    failureSummary(): ReplToolFailureSummary | undefined;
    close(error?: string, terminationReason?: string, cancelled?: boolean): void;
    closeUnretained(pending: PendingReplToolCall | undefined): void;
    private reserveCriticalOutput;
    private omitRetainedCall;
    snapshot(): ReplToolCallsDisplay | undefined;
    /**
     * 执行中的展示快照：未完成的调用标 `running`，耗时按已运行时长实时算。
     * 每秒一次的流式帧用它原地刷新同一行，终态仍走 `snapshot()`。
     */
    liveSnapshot(): ReplToolCallsDisplay | undefined;
    private toDisplay;
    presentation(): ReplPresentation | undefined;
    container(): ReplContainerMetadata | undefined;
    private fitPresentationBudget;
    private publish;
    private publishSnapshot;
}
