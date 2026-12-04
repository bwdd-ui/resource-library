import type { KitInstalled, KitSeatLink } from './contracts';
/** 挂在 `$.ui` 上的四个动作。 */
export interface KitUiActs {
    readonly press: (target: unknown) => Promise<unknown>;
    readonly input: (target: unknown) => Promise<unknown>;
    readonly select: (target: unknown) => Promise<unknown>;
    readonly mount: (target: unknown) => Promise<unknown>;
}
export declare function uiActsOf(installed: KitInstalled, link: KitSeatLink): KitUiActs;
/** 由宿主挂载 id 造一个冻结的 `Mounted` 句柄。 */
export declare function mountedOf(installed: KitInstalled, mount: number, surface: string): Readonly<Record<string, unknown>>;
//# sourceMappingURL=ui.d.ts.map