import type { DataFsStats } from './index';
/** Absence means the selected filesystem cannot prove a reusable revision. */
export declare function fileRevision(stats: DataFsStats): string | undefined;
