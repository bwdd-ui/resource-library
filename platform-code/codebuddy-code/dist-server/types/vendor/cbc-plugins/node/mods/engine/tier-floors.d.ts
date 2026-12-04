import type { Tier } from '../types';
/** What one `next.to` left behind: the hooks between `from` and `to` are passed by on the way down. */
export interface TierFloor {
    readonly from: Tier;
    readonly to: Tier;
    /** The plugin that called `next.to`. */
    readonly plugin: string;
    /** Set when it continued at `user`: the other plugins of its own tier are passed by too. */
    readonly pastPeers: boolean;
}
export declare const NO_FLOORS: readonly TierFloor[];
/** The plugin whose `next.to` passes a hook of `plugin` at `tier` by, if any. */
export declare function passedBy(floors: readonly TierFloor[], tier: Tier, plugin: string): string | undefined;
/**
 * The floors after a hook of `plugin` at `tier` calls `next.to` with `targets`, the last named applied first.
 * Throws when it names no tier, a tier a dispatch does not continue at, or one its own tier may not reach.
 */
export declare function floorsAfter(floors: readonly TierFloor[], targets: readonly unknown[], hook: {
    readonly plugin: string;
    readonly tier: Tier;
}): readonly TierFloor[];
//# sourceMappingURL=tier-floors.d.ts.map