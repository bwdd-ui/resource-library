import { type ResolvedElementTable } from '../host/element-tables';
import type { EngineInterface, EventInput, EventName, EventResult, Origin, RegisteredMod, Tier } from '../types';
import { type CoreHandler, type DispatchOptions, type EngineLogLevel, type EngineLogSink, type HookFailureReporter, type HookTimerScheduler, type PreparedHookRegistration, type ResolveTableCache } from './hook-context';
import { type HookStream } from './hook-stream';
export { type PreparedHookRegistration, type CoreHandler, type InputEnricher, type CoreAnswers, type HookRuntimeFailure, type HookFailureReporter, type EngineLogSink, type EngineLogLevel, type HookTimerScheduler, type DispatchOptions, ENGINE_ORIGIN, isHookRefusal, isPassedUpAbort, holdsTurn, isInHookFrame, callerTurnHeld, runOutsideHookFrames, withHostHookOperation, withHookWait, withHookSleep, withTrustedHostWait, noteHookForm, noteHookFormOf } from './hook-context';
/**
 * cbc-mods 的 middleware 引擎。
 * pattern 与固定键选中候选，按 tier、注册序成链，每一跳再用当前入参判定 matcher。
 * `next(e)` 继续下游，`next.to(e, ...tiers)` 留下 tier 下限；链尾由宿主的 core 作答。
 * hook 自己的抛错或超时先交给 `.catch`，未作答时按未干预继续，`next.trace` 记录各层结果。
 */
export declare class HooksRegistry {
    private readonly lifetime?;
    readonly timerScheduler?: HookTimerScheduler | undefined;
    constructor(lifetime?: AbortSignal | undefined, timerScheduler?: HookTimerScheduler | undefined);
    private readonly entries;
    private readonly modsByTier;
    private seqCounter;
    private coreHandler;
    private workingDirectory;
    private projectDirectory;
    private enrichInput;
    private coreAnswers;
    /** 每个 plugin 绑定自身身份的 `$`。 */
    private readonly enginesByPlugin;
    /** `ui.resolve` 在加载时的答案，`plugin\0surface\0component` → 表。 */
    private readonly resolveTables;
    private readonly pluginLifetimes;
    private readonly preparation;
    private engine;
    private reportFailure;
    private engineLogSink;
    private readonly passedNotices;
    /**
     * §6.4 — currently-active hook entries on **this** async stack.
     *
     * A hook is never re-entered while its own frame is being dispatched:
     * an `on('*', …)` that calls `$.ui.log(...)` inside itself would
     * otherwise loop, because `ui.log` is itself an event that matches
     * `*` again. `AsyncLocalStorage` scopes this per-dispatch-chain, so
     * two genuinely concurrent dispatches (two mods each `await
     * next(e)`) do not shadow each other's active set.
     */
    private readonly activeEntries;
    /**
     * The name the hop ending at `plugins[at]` reports under (official: the hooks the engine runs in one place are one
     * hop, named by its members joined with `+`). Here each hook reports under its own plugin; a registry whose
     * hooks all run in one place (a plugin test's seat) names the whole run.
     */
    protected hopNameOf(plugins: readonly string[], at: number): string;
    /**
     * The `next.signal` a hook reads, given its frame's signal (what cuts the hook). A registry may abort what
     * hooks read without cutting them (a plugin test's seat, when it closes).
     */
    protected nextSignalOf(frameSignal: AbortSignal): AbortSignal;
    runOutsideHooks<T>(operation: () => T): T;
    /**
     * 订阅 hook 运行期失败（抛错 / 超时且没有 `.catch` 兜住）。
     *
     * 失败**已经**被隔离成「该层未干预」，链路照常往下走。上报是为了让这类故障
     * **可见**：一个抛错的 hook 对外表现是「mod 完全不生效，但日志干净、加载成功」，
     * 不上报就只能靠盲试定位。
     *
     * @param reporter 上报出口；不设则失败仍被隔离，只是无人知晓
     */
    onHookFailure(reporter: HookFailureReporter | undefined): void;
    /**
     * Subscribes the engine's own log lines (official: what the engine logs for a plugin, a `warn` among them
     * reaching a test's told): a call on `$` that is dropped rather than rejected, for one.
     */
    onEngineLog(sink: EngineLogSink | undefined): void;
    /** A target scroll is a host operation; only a resolved move can raise ui.scroll. */
    scrollTo(input: Record<string, unknown>, origin: Origin, signal: AbortSignal): Promise<EventResult>;
    /** One engine log line; a sink that throws loses the line, never the operation that logged it. */
    engineLog(line: string, level?: EngineLogLevel): void;
    /** How long a hook whose budget ran out may take to stop before it counts as overrunning (official `lingerMs`). */
    protected readonly overrunGraceMs: number;
    /**
     * Watches a hook whose budget (or whose `.catch`'s grace) ran out: `running` settles when it stops. Official: one
     * still running `overrunGraceMs` later ignores its signal, which is logged and reported as a second skip; the
     * engine's own hooks are not.
     */
    private watchOverrun;
    /** 设置 `core` 层行为（host 的真实实现）。 */
    setCoreHandler(handler: CoreHandler): void;
    /** 注入 fold 后的默认 `$`（没有 per-plugin 版本时用它）。 */
    setEngine(engine: EngineInterface): void;
    /** 注入某个 plugin 专属的 `$`。 */
    setEngineFor(plugin: string, engine: EngineInterface): void;
    /** Exact plugin surface; hosts must not fall back to another plugin's authority. */
    getEngineFor(plugin: string): EngineInterface | undefined;
    /** Host-only proposed topology; no live hooks, engines or lifetime maps are mutated. */
    withoutRegistrations<T>(names: ReadonlySet<string>, operation: () => T): T;
    private currentPreparation;
    private runPreparation;
    /** Capture once when building a plugin API or scheduling a host callback. */
    signalForPlugin(plugin: string): AbortSignal;
    /** Captured surfaces can act only after their exact registration is published. */
    assertPluginOperation(plugin: string, signal: AbortSignal): void;
    private lifetimeOf;
    private engineOf;
    /**
     * 挂一个 mod：立刻执行 `mod.register(on, options)` 收集注册。
     *
     * 同一 mod 内 `on()` 调用顺序 = middleware 嵌套顺序（先注册的更外层）。
     *
     * **事务语义**：`mod.register()` 是别人的代码，可能在中途抛错。若不回滚，
     * 抛错前注册的那几个 hook 会半截留在链上 —— 一个只生效一半的 mod 比完全
     * 没加载更危险（它的不变量没建立起来）。所以这里记录注册前的水位，出错就
     * 截断回滚，并把异常原样抛给调用方去决定怎么报。
     */
    register(mod: RegisteredMod, signal?: AbortSignal): void | Promise<void>;
    /**
     * Collect replacement hooks without changing the live version, its signals or its engine. With `keepPlace`
     * the replacement's hooks sit where the live version's hooks in the same tier sit; otherwise they come last.
     */
    prepareRegistration(mod: RegisteredMod, signal?: AbortSignal, keepPlace?: boolean): PreparedHookRegistration | Promise<PreparedHookRegistration>;
    /** Renumber a replacement's hooks into the range the live version's hooks of the same tier hold. */
    private seatInPlaceOf;
    private collectRegistration;
    /** Revoke this registration and its captured APIs, leaving other identities intact. */
    unregister(plugin: string): void;
    /** 已挂载 mod 名单（按 tier 分组）。 */
    listMods(): ReadonlyMap<Tier, readonly RegisteredMod[]>;
    private dispatchEntries;
    /** 已注册 hook 数（诊断用）。 */
    registrationCount(): number;
    /**
     * 加载时跑一遍 `ui.resolve`，按「plugin × 面 × 组件」缓存答案 ——
     * `$.ui.resolve(e)` 是**读**不是分发（官方："A read, not a dispatch: the
     * engine ran ui.resolve (the other hooks, then core) at load"）。
     *
     * 没有任何 plugin 挂 `ui.resolve` 时什么都不跑，读的时候直接给 core 表。
     * 只有别的 plugin 挂了才需要为某个 plugin 跑：自己的 hook 不改自己的表。
     *
     * @param plugins 拿 `$` 的 plugin（含宿主自己）
     * @param surfaces 宿主会画的面
     * @param components 所有 RenderComponent
     */
    prepareResolveTables(plugins: readonly string[], surfaces: readonly string[], components: readonly string[], publish?: boolean): Promise<ReadonlyMap<string, ResolveTableCache>>;
    /** Publish only after the corresponding prepared registrations have committed. */
    setResolveTables(tables: ReadonlyMap<string, ResolveTableCache>): void;
    /**
     * `$.ui.resolve(e)` 的读：加载时算好的表；没算过（没人挂 `ui.resolve`、
     * 宿主不画的面、不带 component 的老调用）就是该面的 core 表。
     */
    resolveTable(plugin: string, surface: unknown, component: unknown): ResolvedElementTable;
    /** 是否有 hook 会听到 `event`：宿主据此跳过按键级等高频事件的派发。 */
    hears(event: string): boolean;
    /** 某个 mod 声明过的事件名（`plugin.register.uses.events` 用）。 */
    eventsOf(plugin: string): readonly string[];
    /**
     * 针对某个事件 + 某个 discriminant 字段（如 `ui.render` 的 `component`），
     * 汇总"哪些字段值有 hook 可能触发"—— 给宿主做 **cap 广播**用。
     *
     * ## 为什么需要
     *
     * 每个 Web UI slot 组件 mount 都发一次 `_codebuddy.ai/modRenderRequest`
     * 到 agent、agent dispatch 后再 push 回来，光是 15 slot × N instance 的网络
     * 开销就够呛。若能提前知道"根本没 mod 挂 `on('ui.render', { component: 'X' })`"，
     * slot 组件可以**根本不发 request**，直接走默认 React JSX，零网络。
     *
     * ## 三种返回形态
     *
     * - **`'all'`**：至少有一条 `on('ui.render', hook)` **不带 matcher**（或 matcher
     *   里没有该 discriminant 字段）—— 语义是通配匹配所有值，cap 必须包所有
     *   component；宿主策略是 "只要有通配就都发"，Web UI 无法安全跳过。
     * - **`ReadonlySet<string>`**：所有注册都精确 matcher 该字段，收集所有值。
     * - **空 Set**：一条对该事件感兴趣的 hook 都没 —— slot 完全不发 request。
     *
     * ## 只看该事件的 pattern，不算跨事件的通配
     *
     * `on('*', hook)` 会在 `ui.render` 上触发（`patternMatches` 就是这么做的），
     * 因此也必须视作 wildcard cap，把它返回成 `'all'`。
     *
     * @param event 目标事件名（例如 `'ui.render'`）
     * @param discriminant 目标字段（例如 `'component'`）
     */
    matcherValuesFor(event: EventName, discriminant: string): 'all' | ReadonlySet<string>;
    /**
     * 分发一次事件。
     *
     * @param event 具名事件（`tool.call` / `classic.PreToolUse` / `fs.read` …）
     * @param input 事件入参
     * @param options core 结果覆盖 / 预算覆盖
     */
    dispatch(event: EventName, input: EventInput, options?: DispatchOptions): Promise<EventResult>;
    /**
     * 分发一次**流式**事件（官方 `StreamingEventName`：`turn.step` / `process.spawn`）。
     *
     * 链与 `dispatch` 同一套挑选与排序；每层 hook 是 async generator，`next(e)` 是下面
     * 那条流（`HookStream`），见 `hook-stream.ts`。底层是 `coreStream`，没给时取 core
     * handler 对该事件的答案 `{ value: AsyncGenerator }`。
     */
    dispatchStream(event: EventName, input: EventInput, options?: DispatchOptions & {
        readonly coreStream?: (e: EventInput) => AsyncGenerator<unknown, EventResult>;
    }): HookStream<unknown, EventResult>;
    /**
     * The directory a dispatch runs in: its calling hook's, else the core's. A dispatch outside any session has none.
     * The core is asked only when a hook could read the answer: at `engine.create` the host's services are not up yet.
     */
    private dispatchDirectory;
    /** Paths raise at the dispatch's directory, or ask the core when it had none; the ancestor walk starts at the project's. */
    private raiseBase;
    private reportPassed;
    private dispatchInScope;
    /**
     * The `tool.check` answer a hook gave, as the chain carries it up: settled (official
     * `decider`), then its asker pinned. A seat whose own hooks answer for the engine overrides it.
     */
    protected toolCheckAnswerOf(answer: EventResult, heard: EventResult | undefined, plugin: string): EventResult;
}
//# sourceMappingURL=hooks-registry.d.ts.map