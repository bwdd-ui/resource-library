import type { ChannelActor } from './agent-home-channel-governance';
export type PurgeAgentHomeChannelResult = {
    ok: true;
    channelId: string;
    memberAgentIds: string[];
} | {
    ok: false;
    error: 'DIRECTORY_UNAVAILABLE' | 'CHANNEL_NOT_FOUND' | 'CHANNEL_GOVERNANCE_REQUIRED' | 'CHANNEL_COORDINATION_PENDING';
};
/**
 * Permanently remove one Agent Home channel and every channel-scoped artifact.
 * The directory mutation is serialized first; cleanup is idempotent and
 * best-effort after that durable boundary, so a retry cannot resurrect a
 * removed channel or leave a second copy of the transcript as the source.
 */
export declare function purgeAgentHomeChannel(input: {
    homeDir: string;
    channelId: string;
    actorAgentId?: string;
    /** User-confirmed purge. Retire undelivered outbox rows instead of failing. */
    retirePendingDeliveries?: boolean;
}): Promise<PurgeAgentHomeChannelResult>;
/** Remove channel-scoped files after a directory prune (for example, agent deletion). */
export declare function removeAgentHomeChannelArtifacts(homeDir: string, channelId: string, options?: {
    removeGovernance?: boolean;
}): Promise<void>;
export type CompleteConfirmedChannelPurgeResult = {
    ok: true;
    channelId: string;
    replayed?: boolean;
    retiredDeliveries?: boolean;
} | {
    ok: false;
    error: string;
    message?: string;
    currentRevision?: number;
};
/**
 * One confirmed purge finishes the channel.
 *
 * Active and paused channels are dissolved first. A channel already marked
 * purged still gets its directory row and undelivered deliveries removed,
 * so a previous physical-purge failure can be retried.
 */
export declare function completeConfirmedChannelPurge(input: {
    homeDir: string;
    channelId: string;
    actor: ChannelActor;
    confirmationToken: string;
    expectedRevision?: number;
    idempotencyKey: string;
}): Promise<CompleteConfirmedChannelPurgeResult>;
