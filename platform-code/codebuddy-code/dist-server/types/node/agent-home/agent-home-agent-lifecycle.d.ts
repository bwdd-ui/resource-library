/** Durable Agent Home colleague deletion shared by the tool and HTTP surfaces. */
export type DeleteAgentHomeColleagueResult = {
    ok: true;
    /** False when a run had to stay. The colleague is still on the roster. */
    removed: boolean;
    agentId: string;
    ownedJobIds: string[];
    removedJobIds: string[];
    keptJobIds: Array<{
        jobId: string;
        reason: 'worktree' | 'running' | 'invalid-id' | 'unreadable';
    }>;
    dissolvedChannels: Array<{
        channelId: string;
        memberAgentIds: string[];
    }>;
    electedLeads: Array<{
        channelId: string;
        leadAgentId: string;
    }>;
} | {
    ok: false;
    error: 'DIRECTORY_UNAVAILABLE' | 'DEFAULT_AGENT' | 'AGENT_NOT_FOUND';
};
/**
 * Drop the sidebar row for a colleague run.
 *
 * Unlinking jobAssignments alone turns the run into an ownerless row, which
 * still shows the colleague's name. A readable run with no worktree is stopped
 * and removed. A worktree stays, because that directory may hold unpushed
 * commits. An unreadable state.json stays too: deleting it could hide work
 * we could not inspect.
 */
export declare function removeColleagueRuns(homeDir: string, jobIds: readonly string[]): Promise<{
    removedJobIds: string[];
    keptJobIds: Array<{
        jobId: string;
        reason: 'worktree' | 'running' | 'invalid-id' | 'unreadable';
    }>;
}>;
/**
 * Ids the sidebar can still show for this home: directory agents, channel and
 * group members, session and job owners, governance members and pending
 * invites, plus job directories that no longer have an owner. An unassigned
 * job is its own row and keeps the colleague's name on screen.
 */
export declare function projectAgentHomeSidebarRoster(homeDir: string): Promise<string[]>;
export declare function formatDeleteColleagueResult(result: Extract<DeleteAgentHomeColleagueResult, {
    ok: true;
}>): {
    content: string;
    error?: string;
};
/**
 * Remove a persistent Agent Home colleague, its ownership mappings, and the
 * sidebar runs that would otherwise remain as ownerless jobs.
 */
export declare function deleteAgentHomeColleague(input: {
    homeDir: string;
    agentId: string;
    actorAgentId?: string;
}): Promise<DeleteAgentHomeColleagueResult>;
