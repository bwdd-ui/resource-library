/** Model-facing pin/unpin for channel decisions. Pins live in directory.json so the
 * history reader and the Web UI share one decision sink. */
import { type AgentHomeChannel } from './agent-home-directory';
export type ChannelPinMutationError = 'directory-unavailable' | 'channel-not-found' | 'message-not-found' | 'message-ambiguous';
export declare function setAgentHomeChannelMessagePinned(input: {
    homeDir: string;
    channelId: string;
    messageId: string;
    pinned: boolean;
    actorAgentId?: string;
}): Promise<{
    ok: true;
    channel: AgentHomeChannel;
    messageId: string;
    pinned: boolean;
} | {
    ok: false;
    error: ChannelPinMutationError;
}>;
