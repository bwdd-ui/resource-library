/** Read-only channel summary for ListColleagues. Never repairs membership or lifecycle. */
import type { ChannelLifecycle, ChannelRole, ChannelTaskPolicy } from './agent-home-channel-governance';
export interface ChannelRosterTask {
    status: string;
    coordinationState?: string;
}
export interface ChannelRosterProjectionInput {
    channelId: string;
    lifecycle?: ChannelLifecycle;
    revision?: number;
    leadAgentId?: string;
    memberAgentIds: readonly string[];
    owner?: {
        kind: string;
        id: string;
    };
    roles?: Record<string, ChannelRole>;
    pendingInvites?: number;
    taskPolicy?: ChannelTaskPolicy;
    selfId: string;
    selfIsDefaultAgent: boolean;
    tasks?: readonly ChannelRosterTask[];
}
export interface ChannelRosterSummary {
    channelId: string;
    lifecycle: ChannelLifecycle;
    revision: number;
    role: ChannelRole | 'none';
    pendingInvites: number;
    activeTasks: number;
    settlement?: ChannelTaskPolicy;
    blockedReason?: string;
}
export declare function projectChannelRoster(input: ChannelRosterProjectionInput): ChannelRosterSummary;
export declare function formatChannelRosterSummary(summary: ChannelRosterSummary): string;
