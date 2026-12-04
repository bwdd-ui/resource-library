import type { Settings } from '../settings/settings-protocol';
interface CustomExclusionPaths {
    fileBackupExcludedPaths: string[];
    safeDeleteExcludedPaths: string[];
}
/** 尚未读取设置时返回 undefined，不将未初始化视为空名单。 */
export declare function peekCustomExclusionPaths(): CustomExclusionPaths | undefined;
/** 首次读取时初始化执行快照，已有名单（包括空名单）继续冻结。 */
export declare function resolveCustomExclusionPaths(settings: Pick<Settings, 'sandbox'>): CustomExclusionPaths;
/** 由准备流程在策略准入后显式刷新，无执行作用域时更新独立 CLI 的缓存。 */
export declare function refreshCustomExclusionPaths(settings: Pick<Settings, 'sandbox'>): void;
export {};
