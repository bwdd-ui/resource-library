/**
 * kit（realm 侧）⇄ seat（宿主侧）的交接契约。
 *
 * kit 在测试文件自己的加固 realm 里跑（见 `./kit/index.ts`）；它只通过一个宿主对象
 * {@link KitHost} 触达引擎。这个对象的每个方法都由 `./seat/kit-host.ts` 实现，经
 * `realm.define` 加固后放进 realm。
 *
 * ## 跨界规则（双向都按此执行）
 *
 * - **数据只以字符串过界**：kit 用 `./kit/crossing.ts` 的 `encodeCrossing` 把入参编成
 *   文本再交给宿主；宿主用同一模块的 `decodeCrossing` 在宿主 realm 重建。返回方向相反。
 *   编码保留 `undefined`、`-0`/`NaN`/`Infinity`、`bigint`、`Date`、`RegExp`、`Map`、
 *   `Set`、`Error`（name/message）、稀疏数组；函数与 symbol 不过界（CC 的 vmClone 同样
 *   不搬函数）。这样 `toStrictEqual` 的同原型判定、`toBeInstanceOf(Error)` 在 realm 里
 *   照常成立。
 * - **返回值一律是 realm 值**：同步方法返回原始值；异步方法返回 `realm.adopt(p, false)`
 *   得到的 realm Promise，兑现为原始值（字符串 / 数字 / undefined）。拒绝时是
 *   `realm.makeError(...)` 造的 realm Error（保留 name 与 message，不带宿主栈）。
 * - **函数只从 realm 流向宿主**：`load` 的 `register` / `holding`、hook 本身。宿主把它们
 *   当普通回调调用；hook 收到的 `$` / `e` / `next` 是宿主对象（与生产隔离 mod 同一先例），
 *   kit 侧的 hook 包装负责把 `e` 复制进 realm（`decodeCrossing(encodeCrossing(e))`）。
 */
/**
 * `install` 收到的事件表：`[[noun, [[event, isStream], ...]], ..., ['classic', [[Event, false], ...]]]`。
 * 名单固定为 CC 2.1.316 的引擎调用点（见 `./seat/engine-events.ts`），不随 cbc 的 op 表变化。
 */
export type KitEventTable = ReadonlyArray<readonly [noun: string, events: ReadonlyArray<readonly [event: string, isStream: boolean]>]>;
/** 一个 inline plugin 的线上形状（`register` 已被 kit 取成源码文本）。 */
export interface KitHelperSpec {
    readonly name: string;
    readonly tier: string;
    /** `Function.prototype.toString.call(register)`。 */
    readonly source: string;
}
/** `host.open` 的入参（JSON 文本；宿主按 CC 的规则再校验一遍）。 */
export interface KitSeatSpec {
    /** 被测 plugin 的层（文件级 `tier(...)`，缺省 `user`）。 */
    readonly tier: string;
    readonly plugins: readonly KitHelperSpec[];
    /** `test(name, { options })`；缺省则不带这个键。 */
    readonly options?: Readonly<Record<string, string | number | boolean | readonly string[]>>;
}
/** 引擎的 `on`（seat 把测试 hooks 以 plugin `test` 注册时交给 kit 回放）。 */
export type KitEngineOn = (pattern: string, matcherOrHook: unknown, hook?: unknown) => KitRegistration;
/** `on(...)` 的返回：只有 `.catch(handler)`。 */
export interface KitRegistration {
    catch(handler: unknown): unknown;
}
/** seat 关闭时宿主交还的内容（编码后过界）。 */
export interface KitSeatEnd {
    /** `''`，或 `the engine reported:\n` + 每行缩进两格。 */
    readonly told: string;
    /** 测试自己的 hook 以错误形状作答（CC `skip.kind === 'shape'`），文本已去掉 `test: ` 前缀。 */
    readonly failed?: {
        readonly text: string;
        readonly event: string;
    };
}
/** 流式事件的一步（编码后过界）。 */
export interface KitStreamStep {
    readonly done: boolean;
    readonly value: unknown;
}
/** 挂载句柄上的动作名（与 CC 挂载句柄的动作相同）。 */
export type KitMountedAct = 'drawn' | 'find' | 'findAll' | 'press' | 'input' | 'select' | 'key' | 'pointer' | 'post' | 'advance' | 'resize' | 'redraw' | 'unmount';
/**
 * 宿主交给 kit 的唯一对象（方法集同 CC 的宿主对象，另加流式拉取的两个细分方法）。
 *
 * 所有 `*Text` 参数与 `Promise<string>` 返回都是 `encodeCrossing` 的文本。
 * 同步方法在校验失败时同步抛出 realm Error。
 */
export interface KitHost {
    /** 为一个 test 开 seat（此时什么都不加载）；返回 seat id。`specText` 是 {@link KitSeatSpec} 的编码。 */
    open(specText: string): number;
    /**
     * 第一次调用 `$` 时加载 seat：写 inline plugins、加载被测 plugin / helpers / `test`。
     * `register` 把记录下的 `on` 子句回放到引擎 `on` 上；`holding` 返回当前正在执行
     * （不在 `next` 里）的测试 hook 数；`patterns` 是测试注册过的事件模式，宿主据此先行
     * 校验（CC 由扫描器在 `test` 模块加载时拒绝）。
     */
    load(seat: number, register: (on: KitEngineOn) => void, holding: () => number, patterns: readonly string[]): Promise<void>;
    /** `$.<noun>.<event>(input)`：沿链分发（引擎 origin、无补全）；兑现为结果的编码。不 settle。 */
    call(seat: number, event: string, inputText: string): Promise<string>;
    /** 开一个流式分发（`turn.step`）；兑现为流 id。 */
    stream(seat: number, event: string, inputText: string): Promise<number>;
    /** 拉流的下一步；兑现为 {@link KitStreamStep} 的编码。 */
    pull(stream: number): Promise<string>;
    /** 提前结束一个流（generator 的 `return()`）。 */
    release(stream: number): Promise<void>;
    /** `$.ui.press(target)`，动作后 settle；兑现为结果的编码。 */
    press(seat: number, targetText: string): Promise<string>;
    /** `$.ui.input(target)`，同上。 */
    input(seat: number, targetText: string): Promise<string>;
    /** `$.ui.select(target)`，同上。 */
    select(seat: number, targetText: string): Promise<string>;
    /** `$.ui.mount(target)`：挂载并 settle；兑现为挂载 id。 */
    mount(seat: number, targetText: string): Promise<number>;
    /** 挂载句柄上的一个动作：读动作先 settle，其余动作后 settle；兑现为结果的编码。 */
    mounted(mount: number, act: KitMountedAct, argsText: string): Promise<string>;
    /** 关 seat：中止、卸载、恢复全局、删临时目录；兑现为 {@link KitSeatEnd} 的编码。 */
    close(seat: number): Promise<string>;
    /** settle 循环：`mock.clock` 的 advance 用。 */
    settle(): Promise<void>;
    /** 宿主的 `performance.now()`。 */
    now(): number;
}
//# sourceMappingURL=kit-host-contract.d.ts.map