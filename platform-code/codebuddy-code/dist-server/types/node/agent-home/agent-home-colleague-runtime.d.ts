/**
 * Runtime effects for colleague availability changes.
 *
 * The directory command is deliberately pure and durable.  This adapter owns
 * the process side effect so a pause cannot leave an idle worker resident and a
 * resume cannot report success before a replacement worker is actually owned.
 */
import { type AgentViewActionDeps } from '../agent-view/agent-view-actions';
import type { IJobStore } from '../agent-view/agent-view-protocol';
export interface ColleagueRuntimeProcessManager {
    forkBgSession: AgentViewActionDeps['processManager']['forkBgSession'];
    sendSignal: AgentViewActionDeps['processManager']['sendSignal'];
    isProcessRunning: AgentViewActionDeps['processManager']['isProcessRunning'];
    waitForExit: AgentViewActionDeps['processManager']['waitForExit'];
}
export interface ColleagueRuntimeDeps {
    homeDir: string;
    store: IJobStore;
    processManager?: ColleagueRuntimeProcessManager;
    logDir: string;
}
export type ColleagueRuntimeResult = {
    ok: true;
    jobId?: string;
    changed: boolean;
} | {
    ok: false;
    jobId?: string;
    error: string;
};
/**
 * Apply the process side of a persisted colleague pause/resume.
 *
 * A stopped job remains assigned to the colleague so ListColleagues keeps the
 * stable session identity. Resume is serialized by respawnJob's launch token;
 * concurrent callers therefore get one owner and explicit errors for losers.
 */
export declare function applyColleagueRuntimeAction(input: ColleagueRuntimeDeps & {
    agentId: string;
    action: 'pause' | 'resume';
}): Promise<ColleagueRuntimeResult>;
