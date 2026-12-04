import type { KitInstalled, KitSeatLink } from './contracts';
/** 引擎 `$`：noun → 事件函数表。 */
export type KitEngine = Readonly<Record<string, Readonly<Record<string, unknown>>>>;
export declare function engineOf(installed: KitInstalled, link: KitSeatLink): KitEngine;
//# sourceMappingURL=engine.d.ts.map