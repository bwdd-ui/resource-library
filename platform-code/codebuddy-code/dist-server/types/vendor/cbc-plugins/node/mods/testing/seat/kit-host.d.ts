/**
 * 交给 kit 的宿主对象。
 *
 * 管所有 seat（按 id），把 `KitHost` 的每个方法接到 `TestSeat` 上；返回值按
 * `../kit-host-contract.ts` 的跨界规则交回 realm。`press/input/select/mounted(非读)` 动作后、
 * `mounted(读)` 动作前、`mount` 之后 settle（`./settle.ts`），`call/stream` 不 settle。
 *
 * `call` 的结果按 vmClone 规则交回（`encodeVmClone`：只留普通对象与数组），流的每一步再整体深冻结（同 CC）。
 *
 * 同步方法（`open`、`now`）失败时抛 `realm.makeError(...)`；异步方法一律返回 `realm.adopt(p, false)`，
 * 兑现为字符串 / 数字 / undefined，拒绝为 realm Error（保留 name 与 message）。
 *
 * kit 交来的文本与 pattern 列表是测试 realm 的值（测试代码改写了 realm 的全局时可以不是字符串 / 普通数组）：
 * 宿主不对它们调 `String` / `Array.from`，转换在那个 realm 里做（`./test-realm.ts` 的 `RealmReads`）。
 */
import { type Realm } from '../../../../../cbc-worker/node/guest/index.js';
import type { KitHost } from '../kit-host-contract';
import type { PluginTestBrand } from '../protocol';
import type { RealmReads } from './test-realm';
export interface KitHostOptions {
    readonly realm: Realm;
    /** 在测试 realm 里转换 kit 交来的值（`createTestRealm` 的结果）。 */
    readonly reads: Pick<RealmReads, 'text' | 'list'>;
    /** plugin 根目录（被测 plugin）。 */
    readonly root: string;
    readonly brand: PluginTestBrand;
    readonly env?: NodeJS.ProcessEnv;
    readonly debug?: (line: string) => void;
}
export interface KitHostHandle {
    /** 已可直接 `kit.install(handle.host, eventsText)` 的宿主对象（方法会被 realm 加固）。 */
    readonly host: KitHost;
    /** 关掉仍开着的 seat（文件结束时）。 */
    dispose(): Promise<void>;
}
export declare function createKitHost(options: KitHostOptions): KitHostHandle;
//# sourceMappingURL=kit-host.d.ts.map