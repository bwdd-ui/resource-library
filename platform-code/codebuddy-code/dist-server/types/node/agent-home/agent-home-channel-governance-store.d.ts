import { type ApplyChannelCommandInput, type ApplyChannelCommandResult, type ChannelGovernanceState } from './agent-home-channel-governance';
import { type AgentHomeChannel, type AgentHomeDirectoryFile } from './agent-home-directory';
declare const GOVERNANCE_VERSION = 1;
export interface AgentHomeChannelGovernanceFile {
    version: typeof GOVERNANCE_VERSION;
    channels: Record<string, ChannelGovernanceState>;
}
export interface ApplyPersistedChannelCommandInput extends Omit<ApplyChannelCommandInput, 'state'> {
    homeDir: string;
    channelId: string;
}
export type ApplyPersistedChannelCommandResult = (Extract<ApplyChannelCommandResult, {
    ok: true;
}> & {
    channel: AgentHomeChannel;
}) | Extract<ApplyChannelCommandResult, {
    ok: false;
}>;
export declare function agentHomeChannelGovernancePath(homeDir: string): string;
export declare function readAgentHomeChannelGovernanceFile(homeDir: string): Promise<AgentHomeChannelGovernanceFile>;
/**
 * Apply a governance command while holding the same directory lock as the
 * existing Agent Home controller. The governance projection is stored beside
 * directory.json, while the channel remains the compatibility projection used
 * by existing speech/task code.
 */
export declare function applyPersistedChannelGovernanceCommand(input: ApplyPersistedChannelCommandInput): Promise<ApplyPersistedChannelCommandResult>;
/**
 * Drop one colleague from every governance channel the sidebar can still read.
 * Dissolved channels go away entirely. Pending invites for that id are dropped
 * so a later accept cannot put them back on a member list.
 */
export declare function forgetColleagueChannelGovernance(homeDir: string, agentId: string, dissolvedChannelIds: readonly string[]): Promise<void>;
export declare function removeAgentHomeChannelGovernance(homeDir: string, channelId: string): Promise<void>;
/**
 * Project one channel's directory mutation (the legacy HTTP PATCH facade) into
 * the governance sidecar under the caller's directory lock. The legacy PATCH
 * contract only mutates directory.json; without this dual-write the sidecar
 * and the directory disagree and later governance commands act on the stale
 * half. Skips the write when the projection already matches.
 */
export declare function projectChannelGovernancePatchToSidecar(homeDir: string, directory: AgentHomeDirectoryFile, channelId: string): Promise<void>;
/**
 * Lock-free drift probe for the read fast path: true when the governance
 * sidecar holds authority state that differs from the directory projection.
 * Callers use it to decide whether the next load must run the locked
 * reconcile heal; it never writes.
 */
export declare function detectAgentHomeChannelGovernanceDrift(homeDir: string, directory: AgentHomeDirectoryFile): Promise<boolean>;
/**
 * Read-path reconcile. The sidecar is the governance authority: where its
 * standing state disagrees with the directory projection (crash between the
 * two writes, legacy PATCH that predated the dual-write), heal the directory
 * channel from the sidecar and persist the correction. Channels missing from
 * the sidecar keep their directory state untouched.
 */
export declare function reconcileAgentHomeChannelGovernance(homeDir: string, directory: AgentHomeDirectoryFile): Promise<AgentHomeChannelGovernanceFile>;
export {};
