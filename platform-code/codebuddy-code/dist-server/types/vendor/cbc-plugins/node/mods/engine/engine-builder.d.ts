import type { EngineInterface, RegisteredMod, Tier } from '../types';
import { type HooksRegistry } from './hooks-registry';
/** 判断一个值是否 withhold 占位。 */
export declare function isWithheld(v: unknown): boolean;
/**
 * 宿主规则：调用方所在的 hooks module 已不在加载之列，它在 `$` 上的调用由宿主拒绝。由 registry 的
 * `assertPluginOperation` 抛出（目前只有 `plugin test` 的 seat 关闭之后），本文件按调用点拼出 CC 的文本：
 *
 * - 模块还有 hook 在跑（退役中）：主语是 plugin 名；hook 都结束、模块卸掉之后，主语是 `environment ${id}`
 *   （CC 卸载时忘掉了模块的名字，只剩环境编号；没有编号时仍用 plugin 名）。
 * - `$.clock.after` / `$.clock.every`：卸掉之后同步抛 `${plugin}: its environment was unloaded`；退役中照样交回
 *   Timer，它的等待被宿主拒绝，回调不会跑，只记一条警告。
 * - `$.clock.sleep`：卸掉之后不再经宿主，以 `${plugin}: its environment was unloaded` 拒绝（毫秒数的检查在前）；
 *   退役中同其余调用，由宿主规则拒绝。
 * - 流式调用（`$.process.spawn`）照样交回流，拒绝在迭代时抛出。
 * - `$.ui.resolve` 是模块自己手里那张表的读，不经宿主，不受此规则影响。
 */
export declare class ModuleNotLoadedRefusal extends Error {
    readonly subject: string;
    readonly isUnloaded: boolean;
    constructor(subject: string, isUnloaded: boolean);
}
/**
 * 构造 `$` —— 每个方法都经 `registry.dispatch()`，因此上层 mod 可以拦截、
 * 改写、拒绝任何一次能力调用（`sec-default` 式管控 / 审计 mod 的基础）。
 *
 * 两类方法：
 * - **Op 方法**（`OP_TABLE`）：分发 `<noun>.<op>` op 事件，结果取 `{ value }`；
 *   `{ deny }` 则抛错（调用方视为能力被拒）。
 * - **Event call 方法**（`EVENT_CALL_TABLE`）：分发 middleware 事件，
 *   原样返回事件结果（`tool.call` / `command.run` / `session.start` …）。
 *
 * 每次分发都带上 `origin = { plugin, tier }` —— 官方语义里 `next.origin` 是
 * **发起调用的那个 plugin**，`sec-default` 的 `tool.register` 就靠它判断
 * 「调用者是组织装的还是用户装的」。
 *
 * @param registry 事件引擎
 * @param plugin 该 `$` 所属 plugin 的身份（name / root / tier）
 */
export declare function buildBaseSurface(registry: HooksRegistry, plugin: {
    readonly name: string;
    readonly root: string;
    readonly tier?: Tier;
}): EngineInterface;
/** `engine.create` fold 期间发现的违规。 */
export interface NounViolation {
    /** 被试图替换的 noun。 */
    readonly noun: string;
    readonly reason: string;
}
/** 一份 `$` 的归属：名字、root 与 tier（`next.origin`、`$.plugin` 都按它）。 */
interface SurfaceOwner {
    readonly name: string;
    readonly root: string;
    readonly tier?: Tier;
}
/**
 * 跑 `engine.create` fold 组装最终 `$`。
 *
 * 语义对齐官方：
 * - 一次构建只派发一次 `engine.create`，每个 hook 跑一次（V61）。
 * - `next(e)` 直接 resolve 成 **`$` 本身**（`NextResult<'engine.create'> =
 *   EngineInterfaceBuilt`），所以官方 mod 的 `{ ...await next(e), telemetry }`
 *   能原样工作；其中 core 的 noun 是接收它的那个 plugin 自己的（见 {@link CoreBindings}）。
 * - 一个 step **可以 ADD** noun
 * - 一个 step **可以 WITHHOLD** noun（返回时不带某个 key，或不调 `next`）
 * - 一个 step **不可 REPLACE** core 提供的 noun
 * - fold 完成后 `$` 冻结；每个 owner 的 `$` 里 core noun 是它自己的，plugin 加的 noun 大家共用。
 *
 * ## 违规不连坐
 *
 * 试图替换 core noun 时**不让整个 fold 失败** —— fold 走的是整条 `engine.create`
 * 链（含所有 mod 的 step），一个 mod 的违规若抛错，会让**其他无辜 mod 和 host
 * 都拿不到 `$`**。正确的隔离是：丢弃违规那个 noun（换回 core 的原值），通过
 * `onViolation` 报出来，fold 照常完成。
 *
 * @param registry 事件引擎（已 register 全部 mod）
 * @param mods 参与 fold 的 mod 名单（决定 `engine.create` 的 `plugins` 入参）
 * @param plugins 各份 `$` 的归属（含 tier，用于 `next.origin`）；共享 fold，每份 core 能力各自绑定。
 * @param onViolation 发现违规时的回调（不传则静默丢弃）
 */
export declare function buildEngineInterfaces(registry: HooksRegistry, mods: readonly RegisteredMod[], plugins: readonly SurfaceOwner[], onViolation?: (violation: NounViolation) => void, strict?: boolean): Promise<ReadonlyMap<string, EngineInterface>>;
/** Builds a single owner surface; hosts with several owners use one buildEngineInterfaces call. */
export declare function buildEngineInterface(registry: HooksRegistry, mods: readonly RegisteredMod[], plugin: SurfaceOwner, onViolation?: (violation: NounViolation) => void, strict?: boolean): Promise<EngineInterface>;
export {};
//# sourceMappingURL=engine-builder.d.ts.map