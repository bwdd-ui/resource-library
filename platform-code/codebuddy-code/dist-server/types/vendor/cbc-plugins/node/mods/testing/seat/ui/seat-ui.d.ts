/**
 * 一个 seat 的 ui 宿主——seat 与 ui 之间的契约。
 *
 * `../seat.ts`、`../kit-host.ts` 只通过这里的 {@link SeatUiHost} 触达 ui；
 * 实现在 `createSeatUi` 与 `./*.ts`。入参 `target` / `args` 都已在宿主 realm 里（已 `decodeCrossing`），
 * 校验失败抛出带 CC 文本的 Error。settle 由 `../kit-host.ts` 负责，这里不 settle。
 */
import type { HooksRegistry } from '../../../engine/hooks-registry';
import type { KitMountedAct } from '../../kit-host-contract';
import type { PluginTestBrand } from '../../protocol';
export interface SeatUiContext {
    readonly registry: HooksRegistry;
    readonly brand: PluginTestBrand;
    /** 本 seat 的 told 行（找 `ui.render (${component}) refused: ` 用）。 */
    readonly toldLines: () => readonly string[];
    /** 等本 seat 加载完成（mount 之前）。 */
    readonly ready: () => Promise<void>;
    /** seat 是否已关闭（mount 中途关闭报 `$.ui.mount: the test ended while the drawing was being raised`）。 */
    readonly closed: () => boolean;
    readonly debug: (line: string) => void;
}
/** 一个挂载（CC `Mounted` 的宿主侧）。 */
export interface SeatMount {
    readonly id: number;
    readonly surface: string;
    /** 一个动作；`args` 按 `./act-schemas.ts` 的 `MOUNTED_ACT_SCHEMA`（标签 `a mounted drawing`）校验。 */
    act(act: KitMountedAct, args: unknown): Promise<unknown>;
}
/** 读动作：先 settle 再读（其余动作后 settle）。 */
export declare const MOUNTED_READS: ReadonlySet<KitMountedAct>;
export interface SeatUiHost {
    /** `$.ui.press(target)`。 */
    press(target: unknown): Promise<unknown>;
    /** `$.ui.input(target)`。 */
    input(target: unknown): Promise<unknown>;
    /** `$.ui.select(target)`。 */
    select(target: unknown): Promise<unknown>;
    /** `$.ui.mount(target)`：raise `ui.render`、等 Client 离开 loading（2000 ms）。 */
    mount(target: unknown): Promise<SeatMount>;
    /** 某个挂载（按 id）；不存在返回 undefined。 */
    mounted(id: number): SeatMount | undefined;
    /** `ui.invalidate` 到达 core：把该 plugin 的绘制标脏。 */
    markStale(plugin: string): void;
    /** 是否正在派发 `ui.render`（`state.set` 的「drawing is pure」拒绝用）。 */
    isRendering(): boolean;
    /** 重绘所有已标脏的挂载（settle 第 3 步）。 */
    refresh(): Promise<void>;
    /** 释放所有挂载（seat 关闭时）。 */
    release(): Promise<void>;
}
/**
 * 测试自己的 `$.ui.render(e)`（引擎层调用）：`raise` 是 seat 的那次分发。分发期间算作「正在绘制」，
 * 答案里的树（含闭包）留在宿主登记成可交互元素，交回测试的是纯数据的 drawing（CC：`$.ui.render` 兑现为 drawing）。
 * 由 seat 在 `call('ui.render', e)` 时调用；`ui` 不是 {@link createSeatUi} 造的就只做分发。
 */
export declare function renderOnSeatUi(ui: SeatUiHost, input: unknown, raise: () => Promise<unknown>): Promise<unknown>;
/** 挂载 id 在整个文件内唯一（kit 以 id 调 `host.mounted`）。 */
export declare function createSeatUi(context: SeatUiContext, nextMountId: () => number): SeatUiHost;
//# sourceMappingURL=seat-ui.d.ts.map