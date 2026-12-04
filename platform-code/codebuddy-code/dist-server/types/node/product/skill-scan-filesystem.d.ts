import type { DataFs } from '../data-fs';
/** One discovery's IO snapshot; never retained across workspaces or filesystem scopes. */
export declare class SkillScanFileSystem {
    readonly filesystem: DataFs;
    private readonly directories;
    private readonly paths;
    constructor(filesystem: DataFs);
    /** Unlisted parents still require a probe, e.g. metadata above a selected root. */
    isKnownMissing(file: string): boolean;
}
