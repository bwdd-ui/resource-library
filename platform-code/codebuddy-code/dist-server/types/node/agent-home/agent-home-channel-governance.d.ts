/** Pure channel-governance transition seam. Adapters own persistence and effects. */
export type ChannelLifecycle = 'active' | 'paused' | 'draining' | 'archived' | 'purged';
export type ChannelRole = 'owner' | 'lead' | 'member' | 'observer';
export type ChannelTaskPolicy = 'drain' | 'cancel' | 'transfer' | 'park';
export type ChannelCapability = 'speak' | 'dispatch' | 'review' | 'invite' | 'remove' | 'transfer_lead' | 'pause' | 'archive';
export interface ChannelActor {
    kind: 'user' | 'agent' | 'external';
    id: string;
}
export interface ChannelInvite {
    id: string;
    memberAgentId: string;
    invitedBy: ChannelActor;
    createdAt: number;
}
export interface ChannelOperation {
    idempotencyKey: string;
    fingerprint: string;
    actorKey: string;
    revision: number;
    eventType: ChannelEvent['type'];
}
export interface ChannelGovernanceState {
    channelId: string;
    lifecycle: ChannelLifecycle;
    revision: number;
    owner: ChannelActor;
    memberAgentIds: string[];
    leadAgentId?: string;
    mutedAgentIds: string[];
    roles: Record<string, ChannelRole>;
    capabilities: Record<string, ChannelCapability[]>;
    pendingInvites: ChannelInvite[];
    taskPolicy?: ChannelTaskPolicy;
    operations: ChannelOperation[];
    /** Set when the channel is archived. Restore clears it. */
    archivedAt?: number;
    /** Physical purge is refused before this time unless retention is waived. */
    retainUntil?: number;
    purgedAt?: number;
    retentionWaived?: boolean;
    /** Lifecycle the channel came from when dissolve started. Consumed by dissolve_rollback. */
    drainingFrom?: 'active' | 'paused';
}
export type ChannelCommand = {
    type: 'invite';
    memberAgentId: string;
} | {
    type: 'add';
    memberAgentId: string;
} | {
    type: 'accept' | 'reject';
    inviteId: string;
    reason?: string;
} | {
    type: 'remove';
    memberAgentId: string;
    taskPolicy?: ChannelTaskPolicy;
} | {
    type: 'leave';
    replacementLeadId?: string;
} | {
    type: 'transfer_lead';
    memberAgentId: string;
} | {
    type: 'rename';
    name: string;
} | {
    type: 'mute';
    memberAgentId: string;
    muted: boolean;
} | {
    type: 'pause' | 'resume';
} | {
    type: 'archive';
    taskPolicy: ChannelTaskPolicy;
} | {
    type: 'restore';
} | {
    type: 'dissolve';
    taskPolicy: ChannelTaskPolicy;
    confirmationToken: string;
} | {
    type: 'purge';
    confirmationToken: string;
    waiveRetention?: boolean;
}
/**
 * Undo a committed dissolve while the physical purge has not landed.
 * Authorized by the same confirmation token so only the confirmed purge
 * flow can pull a channel back out of draining.
 */
 | {
    type: 'dissolve_rollback';
    confirmationToken: string;
};
export interface ApplyChannelCommandInput {
    state: ChannelGovernanceState;
    actor: ChannelActor;
    command: ChannelCommand;
    expectedRevision: number;
    idempotencyKey: string;
    now?: number;
    /**
     * When set, a newly chosen lead must pass. Callers that have no capability
     * profiles omit it and keep the historical first-remaining-member fallback.
     */
    canLead?: (agentId: string) => boolean;
    /** Skipped until nobody else can take the lead. The store passes the default agent. */
    leadAvoidIds?: readonly string[];
}
export interface ChannelEvent {
    type: 'channel_member_invited' | 'channel_member_added' | 'channel_member_invite_accepted' | 'channel_member_invite_rejected' | 'channel_member_removed' | 'channel_member_left' | 'channel_lead_transferred' | 'channel_renamed' | 'channel_member_muted' | 'channel_paused' | 'channel_resumed' | 'channel_archived' | 'channel_restored' | 'channel_draining_started' | 'channel_dissolve_rolled_back' | 'channel_purged';
    channelId: string;
    revision: number;
    actor: ChannelActor;
    fields: Record<string, unknown>;
}
export type ChannelErrorCode = 'CHANNEL_NOT_FOUND' | 'CHANNEL_REVISION_CONFLICT' | 'CHANNEL_IDEMPOTENCY_CONFLICT' | 'CHANNEL_COMMAND_INVALID' | 'CHANNEL_FORBIDDEN' | 'CHANNEL_MEMBER_EXISTS' | 'CHANNEL_MEMBER_NOT_FOUND' | 'CHANNEL_INVITE_NOT_FOUND' | 'CHANNEL_LIFECYCLE_INVALID' | 'CHANNEL_CONFIRMATION_REQUIRED' | 'CHANNEL_RETENTION_ACTIVE';
/** Archived channels stay restorable until this window ends. Explicit purge can waive it. */
export declare const AGENT_HOME_CHANNEL_RETENTION_MS: number;
export type ApplyChannelCommandResult = {
    ok: true;
    state: ChannelGovernanceState;
    event: ChannelEvent;
    replayed?: boolean;
} | {
    ok: false;
    error: ChannelErrorCode;
    currentRevision: number;
    message: string;
};
export declare function createChannelGovernanceState(input: {
    channelId: string;
    owner: ChannelActor;
    memberAgentIds: readonly string[];
    leadAgentId?: string;
    revision?: number;
}): ChannelGovernanceState;
export declare function applyChannelGovernanceCommand(input: ApplyChannelCommandInput): ApplyChannelCommandResult;
