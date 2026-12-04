import type { Tier } from './types';
/** 会话临时根（`capabilitiesRoots` / `--plugin-dir`）的 marketplace 命名空间：`session-` 加 24 位十六进制。 */
export declare const isSessionRootMarketplace: (marketplace: string) => boolean;
/** 官方对 `--plugin-dir` 一类临时插件使用的 marketplace 名。 */
export declare const INLINE_MARKETPLACE = "inline";
/**
 * 一个插件可被哪些 id 指代：`name@marketplace`；会话临时根还可写成 `name@inline`
 * （其 marketplace 是不透明的会话命名空间，宿主无法预知）。
 */
export declare function pluginIdsOf(plugin: {
    readonly name: string;
    readonly marketplaceName: string;
}): readonly string[];
export interface ModPlacementResult {
    readonly tier: Extract<Tier, 'prepend' | 'user' | 'append'>;
    /** 同一 tier 内的次序；`user` 恒为 0（保持装载顺序）。 */
    readonly rank: number;
}
//# sourceMappingURL=placement.d.ts.map