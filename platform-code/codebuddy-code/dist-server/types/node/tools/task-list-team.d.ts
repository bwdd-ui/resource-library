import type { TeamManager } from '../agent-team/team-protocol';
/**
 * Task list id the current team contributes to the Task* tools.
 *
 * An auto-team is created implicitly by the first named or background Agent, after the lead
 * may already have tasks in its own session list, and its team task directory is removed when
 * the auto-team is cleaned up. It therefore keeps the lead session's list; every member,
 * including agents spawned by members, resolves to the same lead-owned id.
 */
export declare function resolveTeamTaskListId(teamManager: TeamManager | undefined): string | undefined;
