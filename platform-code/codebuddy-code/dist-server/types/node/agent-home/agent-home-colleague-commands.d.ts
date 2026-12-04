/**
 * Colleague administration. The user session applies the change. Another
 * teammate can only file an attention request for the user to approve.
 */
import type { ColleagueCapabilityProfile } from './agent-home-capability-profile';
export type ColleagueAvailability = 'active' | 'paused' | 'retired';
export type ColleagueManagementAction = 'rename' | 'pause' | 'resume' | 'restart' | 'retire' | 'delete' | 'transfer_jobs' | 'set_capability_profile';
export interface ColleagueManagementRequest {
    id: string;
    action: ColleagueManagementAction;
    requesterAgentId: string;
    name?: string;
    toAgentId?: string;
    capabilityProfile?: ColleagueCapabilityProfile;
    ownerCapability?: boolean;
    createdAt: number;
}
export interface ColleagueAdminAgent {
    id: string;
    name: string;
    availability?: ColleagueAvailability;
    capabilityProfile?: ColleagueCapabilityProfile;
    /** Explicit administer grant. Absent means this teammate cannot manage others. */
    ownerCapability?: true;
    primaryJobId?: string;
    lastChannelSpeechAt?: number;
    pendingManagement?: ColleagueManagementRequest;
    restartRequestedAt?: number;
}
export type ColleagueAdminCommand = {
    type: 'rename';
    name: string;
} | {
    type: 'pause';
} | {
    type: 'resume';
} | {
    type: 'restart';
} | {
    type: 'retire';
} | {
    type: 'delete';
} | {
    type: 'transfer_jobs';
    toAgentId: string;
} | {
    type: 'set_capability_profile';
    capabilityProfile?: ColleagueCapabilityProfile;
    ownerCapability?: boolean;
} | {
    type: 'approve';
} | {
    type: 'reject';
};
export type ColleagueAdminResult = {
    ok: true;
    agent: ColleagueAdminAgent;
    attention?: boolean;
    effect?: 'delete';
    movedJobIds?: string[];
} | {
    ok: false;
    error: 'AGENT_NOT_FOUND' | 'DEFAULT_AGENT' | 'INVALID_INPUT' | 'NOTHING_PENDING' | 'FORBIDDEN' | 'AGENT_KEPT';
    keptJobIds?: Array<{
        jobId: string;
        reason: 'worktree' | 'running' | 'invalid-id' | 'unreadable';
    }>;
};
export declare function applyColleagueAdminCommand(input: {
    agents: readonly ColleagueAdminAgent[];
    jobAssignments: Readonly<Record<string, string>>;
    defaultAgentId: string;
    actor: {
        kind: 'user' | 'agent';
        id: string;
    };
    targetAgentId: string;
    command: ColleagueAdminCommand;
    now?: number;
    requestId?: string;
}): ColleagueAdminResult & {
    jobAssignments?: Record<string, string>;
};
export declare function applyPersistedColleagueAdminCommand(input: {
    homeDir: string;
    actor: {
        kind: 'user' | 'agent';
        id: string;
    };
    targetAgentId: string;
    command: ColleagueAdminCommand;
    now?: number;
    requestId?: string;
}): Promise<ColleagueAdminResult & {
    jobAssignments?: Record<string, string>;
}>;
