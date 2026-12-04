/**
 * Best-effort remote PR/MR status lookup for the Agent Home task board.
 *
 * A local task can be complete while its remote change is still waiting for
 * review, blocked by CI, or already merged. Keep the probe read-only and
 * ephemeral: a network/CLI failure leaves the durable task untouched.
 */
import type { AgentHomeChannelTask, AgentHomeChannelTaskRef } from './agent-home-channel-tasks';
export type AgentHomeRemoteTaskStatus = 'open' | 'draft' | 'checks-passed' | 'checks-failed' | 'waiting_review' | 'status_check' | 'conflict' | 'changes_requested' | 'approved' | 'merged' | 'closed';
export interface AgentHomeRemoteRef {
    provider: 'cnb' | 'github' | 'gitlab';
    repo?: string;
    number: number;
}
interface CnbPullResponse {
    status?: number;
    data?: {
        state?: string;
        is_wip?: boolean;
        blocked_on?: string;
        mergeable_state?: string;
        reviewers?: Array<{
            review_state?: string;
        }>;
    };
}
/** Parse CNB/GitHub pull URLs without treating arbitrary text as a remote ref. */
export declare function parseAgentHomeRemoteRef(ref: AgentHomeChannelTaskRef): AgentHomeRemoteRef | undefined;
interface GitlabMergeRequestResponse {
    state?: string;
    draft?: boolean;
    work_in_progress?: boolean;
    detailed_merge_status?: string;
    merge_status?: string;
    approved?: boolean;
    head_pipeline?: {
        status?: string;
    } | null;
}
export declare function mapGitlabMergeRequestStatus(response: GitlabMergeRequestResponse): AgentHomeRemoteTaskStatus | undefined;
/** Map the read-only CNB pull response to the compact board status vocabulary. */
export declare function mapCnbPullStatus(response: CnbPullResponse): AgentHomeRemoteTaskStatus | undefined;
/** Probe done tasks only; never mutate or persist the local task board. */
export declare function refreshAgentHomeRemoteStatuses(tasks: readonly AgentHomeChannelTask[], cwd: string): Promise<ReadonlyMap<string, AgentHomeRemoteTaskStatus>>;
export {};
