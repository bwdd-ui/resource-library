/** Ceiling for what a colleague may be granted inside a channel. Absent means unrestricted. */
import type { ChannelCapability } from './agent-home-channel-governance';
export declare const COLLEAGUE_CAPABILITY_PROFILES: readonly ["member", "reviewer", "dispatcher"];
export type ColleagueCapabilityProfile = typeof COLLEAGUE_CAPABILITY_PROFILES[number];
export declare function normalizeColleagueCapabilityProfile(raw: unknown): ColleagueCapabilityProfile | undefined;
export declare function colleagueCapabilityCeiling(profile: ColleagueCapabilityProfile | undefined): readonly ChannelCapability[] | undefined;
/** A restricted profile cannot be handed the lead. An unrestricted colleague still can. */
export declare function capabilityProfileAllowsLead(profile: ColleagueCapabilityProfile | undefined): boolean;
