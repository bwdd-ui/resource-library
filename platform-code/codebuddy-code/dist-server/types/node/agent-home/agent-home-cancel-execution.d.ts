/**
 * Cancel must stop a live worker, not only mark the task abandoned.
 * A dead or already finished run is not a failure.
 */
export interface CancelExecutionResult {
    stoppedJobIds: string[];
    attention?: string;
}
export declare function stopCancelableChannelExecutions(input: {
    homeDir: string;
    agentIds: readonly string[];
}): Promise<CancelExecutionResult>;
/** A failed settlement stays visible. It does not roll back or hide the channel. */
export declare function recordChannelAttention(homeDir: string, channelId: string, reason: string): Promise<void>;
