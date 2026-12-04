/** Membership decisions that depend on a colleague's capability ceiling. */
import { type ColleagueCapabilityProfile } from './agent-home-capability-profile';
export declare function decideLeadTransfer(profile: ColleagueCapabilityProfile | undefined): {
    ok: true;
} | {
    ok: false;
    error: 'CAPABILITY_PROFILE_FORBIDDEN';
    message: string;
};
export declare function agentCanLeadChannel(directory: {
    defaultAgentId?: string;
    agents: ReadonlyArray<{
        id: string;
        capabilityProfile?: ColleagueCapabilityProfile;
    }>;
}, agentId: string): boolean;
/**
 * Prefer a member who is allowed to dispatch. `avoidIds` (the default agent,
 * the person who just left) are skipped until nobody else remains.
 */
export declare function electChannelLead(memberAgentIds: readonly string[], canLead: (agentId: string) => boolean, avoidIds?: readonly string[]): string | undefined;
