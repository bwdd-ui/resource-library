/**
 * kit 内部（realm 侧）的模块间契约。
 *
 * kit 的源码全部在 `./` 下，经 `gen-worker-source.mjs` 打成一个 CJS 字符串
 * （`../kit-source.generated.ts`），在测试文件自己的加固 realm 里执行。
 *
 * 写 kit 源码的约束（两位 owner 都要遵守）：
 * - **零运行时 import**：只能 import `./*`、`../protocol` 与 `../kit-host-contract`（后者只用类型）。
 *   realm 的 `require` 只认 `claude-code` 一类外部名，打包器会把 Node 内建写成
 *   `require("node:…")`，在 realm 里直接抛错。
 * - **只用 ECMAScript 内建**：裸 `vm` context 里没有 `structuredClone`、`performance`、
 *   `queueMicrotask`、`setImmediate`、`Buffer`。`setTimeout`/`clearTimeout`/`console` 是 realm
 *   的 endowment；时间与 settle 一律走 `installed().host.now()` / `host.settle()`。
 * - 错误类型用 realm 自己的 `Error` / `TypeError`（直接 `new TypeError(...)` 即可）。
 */
import type { KitEventTable, KitHost, KitSeatEnd } from '../kit-host-contract';
import type { PluginTestTier } from '../protocol';
/** `install` 之后 kit 持有的全部宿主侧信息。 */
export interface KitInstalled {
    readonly host: KitHost;
    readonly events: KitEventTable;
    /** `prepare(binaryName)` 给出的命令名，只用于品牌化的报错。 */
    readonly binaryName: string;
}
/** 测试体：`($, on) => unknown`。 */
export type KitTestBody = ($: unknown, on: unknown) => unknown;
/** 收集到的一个 test（CC collector 的 case）。 */
export interface KitCase {
    /** describe 路径 + 名字，以 ` > ` 连接（空名跳过）。 */
    readonly title: string;
    readonly body: KitTestBody;
    /** 原样保存，开 seat 时才校验（CC `helperSpecOf`）。 */
    readonly plugins: readonly unknown[];
    readonly timeoutMs: number;
    /** `test(name, { options })`；未给为 undefined。 */
    readonly options: Readonly<Record<string, unknown>> | undefined;
}
/** `run()` 关闭收集后拿到的内容。 */
export interface KitCollection {
    readonly cases: readonly KitCase[];
    /** 文件级 `tier(...)`，缺省 `user`。 */
    readonly tier: PluginTestTier;
}
/** 开 seat 的请求。 */
export interface KitSeatRequest {
    readonly plugins: readonly unknown[];
    readonly tier: PluginTestTier;
    readonly options: Readonly<Record<string, unknown>> | undefined;
}
/** seat 关闭后的结论：`failed` 已按 CC 规则取「kit 自己记下的第一个 AssertionError ?? 宿主的 shape 失败」。 */
export type KitSeatOutcome = KitSeatEnd;
/** 一个 test 的 seat（realm 侧）。 */
export interface KitSeat {
    /** 引擎的 `$`（冻结对象，按 `installed().events` 构造）。 */
    readonly $: unknown;
    /** 测试的 `on`；第一次调用 `$` 之后再调用抛 CC 的 TypeError。 */
    readonly on: unknown;
    /** 关 seat（总会在 body 之后调用）。 */
    close(): Promise<KitSeatOutcome>;
}
/** `runCase` 用来开 seat 的函数（由 `./seat.ts` 提供）。开 seat 时的校验错误同步抛出。 */
export type OpenSeat = (installed: KitInstalled, request: KitSeatRequest) => KitSeat;
/**
 * `$` / ui 动作共享的 seat 链接：第一次调用触发宿主 `load`，之后返回同一个 seat id。
 * 由 `./seat.ts` 创建，交给 `./engine.ts` 与 `./ui.ts`。
 */
export interface KitSeatLink {
    /** 宿主 seat id（`host.open` 的返回）。 */
    readonly seat: number;
    /** 确保已加载（只加载一次；失败时每次调用都以同一个错误拒绝）。 */
    loaded(): Promise<number>;
}
//# sourceMappingURL=contracts.d.ts.map