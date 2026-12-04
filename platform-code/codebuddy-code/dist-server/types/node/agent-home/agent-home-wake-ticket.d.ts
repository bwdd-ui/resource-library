/**
 * Channel-scoped wake tickets. A direct message has no channel id and still
 * wakes. A channel ticket is dropped when that channel is no longer active,
 * or when every outstanding task for that teammate on the channel is parked.
 */
import type { AgentHomeChannelTask } from './agent-home-channel-tasks';
import { type AgentHomeDirectoryFile } from './agent-home-directory';
export interface ColleagueWakeTicketView {
    jobId: string;
    channelId?: string;
}
export declare function colleagueWakeTicketDisposition(input: {
    ticket: ColleagueWakeTicketView;
    directory?: AgentHomeDirectoryFile;
    tasks?: readonly AgentHomeChannelTask[];
}): 'wake' | 'drop';
export declare function dropFrozenColleagueWakeTickets(homeDir: string, channelId?: string): Promise<number>;
