import type { ChannelTaskPolicy } from './agent-home-channel-governance';
import { type AgentHomeChannel } from './agent-home-directory';
export interface SettleAgentHomeChannelTasksInput {
    homeDir: string;
    channelId: string;
    policy: ChannelTaskPolicy;
    transferToAgentId?: string;
    now?: number;
    /** Governance revision observed when the lifecycle command committed. */
    expectedGovernanceRevision?: number;
}
export interface SettleAgentHomeChannelTasksResult {
    changed: number;
    revision: number;
    stoppedJobIds?: string[];
    attention?: string;
}
/**
 * Apply the lifecycle policy after a channel governance transition commits.
 * `drain` deliberately leaves work claimable; `park` preserves every task for
 * later restore; `cancel` makes outstanding work terminally abandoned while
 * retaining its task row and event history for audit/recovery.
 */
export declare function settleAgentHomeChannelTasks(input: SettleAgentHomeChannelTasksInput): Promise<SettleAgentHomeChannelTasksResult>;
/**
 * Bring an archived or paused channel back and unpark its tasks.
 * A retry after the channel is already active still clears parked work,
 * so a crash between the two writes can be finished.
 */
export declare function restorePersistedAgentHomeChannel(input: {
    homeDir: string;
    channelId: string;
    actor: {
        kind: 'user' | 'agent' | 'external';
        id: string;
    };
    expectedRevision?: number;
    idempotencyKey: string;
    now?: number;
}): Promise<{
    ok: true;
    channel: AgentHomeChannel;
    revision: number;
    tasksRestored: number;
    replayed?: boolean;
} | {
    ok: false;
    error: string;
    message?: string;
    currentRevision?: number;
}>;
/** Restore only parked work; abandoned work remains terminal by design. */
export declare function restoreAgentHomeChannelTasks(input: {
    homeDir: string;
    channelId: string;
    now?: number;
}): Promise<SettleAgentHomeChannelTasksResult>;
