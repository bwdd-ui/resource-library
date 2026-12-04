import { type HooksRegistry } from '../../engine/hooks-registry';
/** 隐藏 mod 的 plugin 名（只在宿主内部可见；不与任何合法 plugin 名冲突）。 */
export declare const WITHHELD_CORE_PLUGIN: string;
export declare function isWithheldCorePlugin(plugin: string): boolean;
/** 没有人答应一个 ask 时的拒绝。 */
export declare function deniedByNobodyText(tool: string): string;
export declare function registerWithheldToolCallCore(registry: HooksRegistry): () => void;
//# sourceMappingURL=tool-call-core.d.ts.map