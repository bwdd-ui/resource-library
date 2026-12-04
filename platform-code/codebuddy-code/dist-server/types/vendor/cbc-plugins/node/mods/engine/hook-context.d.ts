import { AsyncLocalStorage } from 'node:async_hooks';
import { type ResolvedElementTable } from '../host/element-tables';
import type { CatchHandler, EngineInterface, EventInput, EventName, EventResult, Hook, HookFailure, Matcher, Origin, Pattern, RegisteredMod, Tier, TraceEntry, TraceOutcome } from '../types';
import { type HookStream } from './hook-stream';
import { type ThrownReport } from './thrown-report';
export interface Entry {
    readonly pattern: Pattern;
    readonly tier: Tier;
    readonly plugin: string;
    /** 宿主自己的转发 hook（见 `RegisteredMod.hostOwned`）。 */
    readonly hostOwned?: boolean;
    /** 不进 trace 的一层（见 `RegisteredMod.traceless`）。 */
    readonly traceless?: boolean;
    readonly matcher?: Matcher;
    readonly hook: Hook;
    readonly signal: AbortSignal;
    /** 全局注册序（同 tier 内先注册的更外层）。保留位置的替换版本改用旧版本所占的区间（见 `prepareRegistration`）。 */
    seq: number;
    catchHandler?: CatchHandler;
}
export interface ResolveTableCache {
    readonly table: ResolvedElementTable;
    readonly hooks: readonly Entry[];
    readonly signal: AbortSignal;
}
export interface PluginLifetime {
    readonly controller: AbortController;
    readonly signal: AbortSignal;
}
export interface PreparedHookRegistration {
    /** Host-only preview on this registry; concurrent dispatches retain the live topology. */
    run<T>(operation: () => T): T;
    commit(): void;
    discard(reason?: unknown): void;
}
export interface RegistrationPreview {
    readonly mod: RegisteredMod;
    readonly entries: readonly Entry[];
    readonly lifetime: PluginLifetime;
    engine?: EngineInterface;
}
export interface PreparationScope {
    readonly registrations: ReadonlyMap<string, RegistrationPreview>;
    readonly engines: Map<string, EngineInterface>;
    readonly removed: ReadonlySet<string>;
    active: boolean;
}
/**
 * `core` 层行为：所有 hook 都 `next()` 到底后由它给出结果。
 *
 * `origin` 是**发起这次分发的调用方**（`next.origin` 的同一个值）。core 需要它做
 * 两件事，缺了就做不成：按 plugin 隔离持久化（`$.store` 不能让一个 mod 读到另一个
 * 的键），以及审计「谁动了宿主资源」。
 */
export interface CoreHandler {
    (event: EventName, input: EventInput, origin: Origin): EventResult | Promise<EventResult>;
    /** 会话工作目录，`$.fs.*` 的相对路径基于它解析。包一层 core 时要带上，否则 hook 看到的是调用方写的原样路径。 */
    readonly workingDirectory?: () => string;
    /** The session's project directory, where `$.fs.ancestors` walks from; `workingDirectory` when not given. */
    readonly projectDirectory?: () => string;
}
/**
 * A core's optional `enrich` property: fills the engine-owned fields of an event before any hook
 * sees it (`tool.check`'s `approver` / `isReadOnly`, `settings.read`'s `layers`). A field the caller
 * already set is kept.
 */
export type InputEnricher = (event: EventName, input: EventInput, origin: Origin) => Promise<EventInput>;
/**
 * A core's optional `answers` property: whether it answers `event`. `false` means nothing is below the
 * chain (official: the site installs no core), as in a test seat; without it every event is answered.
 */
export type CoreAnswers = (event: EventName) => boolean;
/** 一次 hook 运行期失败（已被隔离，仅作上报）。 */
export interface HookRuntimeFailure {
    /** 哪个 plugin 的 hook。 */
    readonly plugin: string;
    /** 哪个事件上。 */
    readonly event: EventName;
    readonly kind: HookFailure['kind'];
    readonly message?: string;
    /** The hook answered a result its event cannot read (official: a skip of kind `shape`). */
    readonly shape?: true;
    /** The hook threw and its registration's `.catch` answered in its place (official: it failed closed). */
    readonly caught?: true;
    /**
     * The hook was still running `HOOK_BUDGET.lingerMs` after its budget (or its `.catch`'s grace) ran out, its signal
     * unheeded (official: a second skip, counted toward a runaway).
     */
    readonly overran?: true;
}
/** hook 运行期失败的上报出口。 */
export type HookFailureReporter = (failure: HookRuntimeFailure) => void;
/** The engine's own log lines (`HooksRegistry.onEngineLog`). */
export type EngineLogSink = (line: string, level: EngineLogLevel) => void;
/** How loud an engine log line is (official: a plain line, a warning, an error). */
export type EngineLogLevel = 'info' | 'warn' | 'error';
/** A visual host delivers timer callbacks through its serialized action queue. */
export type HookTimerScheduler = (event: 'clock.after' | 'clock.every', ms: number, callback: () => Promise<void>, signal: AbortSignal) => {
    cancel(): void;
};
/** 一次 dispatch 的可选项。 */
export interface DispatchOptions {
    /** Observe unrecovered failures for this operation without changing fail-open policy. */
    readonly onFailure?: HookFailureReporter;
    /** The whole chain's trace, outermost first, once the dispatch answered. */
    readonly onTrace?: (trace: readonly TraceEntry[]) => void;
    /** Host-owned render targeting keeps policy tiers while selecting one user renderer. */
    readonly renderPlugin?: string;
    /** Target session.start/end without replaying other Mods' named lifecycle hooks.
     * Non-user wildcard policy hooks retain their normal tiers and ordering.
     */
    readonly lifecyclePlugin?: string;
    /** 覆盖本次的 core 结果（不走 `setCoreHandler`）。 */
    /**
     * 覆盖本次的 core 结果（不走 `setCoreHandler`）。
     *
     * 可以是一个**值**，也可以是一个**thunk**。给 thunk 的场合是「core 这一层是
     * 一个动作而不是一个答案」—— 最典型的就是 `tool.call`：core = 真的把工具跑
     * 起来。传值意味着调用方必须先执行再分发，那样一个 `{ deny }` 的 hook 也拦不
     * 住已经发生的副作用；传 thunk 才能做到「链真的走到底才执行」。
     */
    readonly coreResult?: EventResult | ((e: EventInput) => EventResult | Promise<EventResult>);
    /** Host-owned projection (e.g. instruction files → text) at every fold boundary. */
    readonly normalize?: (value: EventInput, previous: EventInput) => EventInput | Promise<EventInput>;
    /**
     * 一个 hook 的 `next(e)` 落定、交给这个 hook 之前，按 hook 所属的 plugin 把下层的结果换成它该看到的那一份
     * （hook 拿到的、`continuation` 记下的都是这一份）。`engine.create` 用它把 core 的 noun 换成接收者自己的
     * （API-ALIGNMENT V61、V70）。
     */
    readonly nextResultFor?: (plugin: string, result: EventResult) => EventResult;
    /** Host cancellation; also inherited by nested dispatches. */
    readonly signal?: AbortSignal;
    /** 覆盖单层 hook 预算（ms）。测试可调小。 */
    readonly budgetMs?: number;
    /**
     * 谁发起了这次分发 —— 即 `next.origin`。
     *
     * 官方语义：「Who raised a dispatch … the **calling** plugin's name and the
     * tier it sits in; the engine reads `engine` in `core`.」
     * 所以它是 **caller** 的身份，整条链每一层看到的都是同一个，不是各层自己。
     *
     * 缺省 `{ plugin: 'engine', tier: 'core' }`（引擎自身的调用点）。
     */
    readonly origin?: Origin;
    /**
     * 只让这个 plugin 的 hook 进链。
     *
     * 官方 `ui.message`：一个 `Client` 实例 post 的数据**只有画它的 plugin 的
     * hooks 看得到** —— 别的 mod 既不该读到它，也不该替它回 `{ props }`。
     */
    readonly plugin?: string;
    /**
     * 不让这个 plugin 的 hook 进链。
     *
     * 官方 `ui.resolve`："own table: hook skipped" —— 一个 plugin 用 `ui.resolve`
     * 给**别的** plugin 改元素，它自己拿到的表不经过自己的 hook。
     */
    readonly excludePlugin?: string;
}
/** 加载时单层 `ui.resolve` hook 的预算：它只该改改构造器，不该做 I/O 等很久。 */
export declare const RESOLVE_BUDGET_MS = 1000;
/** 引擎自身发起调用时的 origin。 */
export declare const ENGINE_ORIGIN: Origin;
/** One link's place in a dispatch's trace: its row once it settles, and the run its latest `next()` went down. */
export interface TraceRun {
    entry?: TraceEntry;
    beneath?: TraceRun;
}
/** `next.trace`: the rows beneath a link, outermost first, each as it stands now. */
export declare function traceBeneath(run: TraceRun): readonly TraceEntry[];
/** A row's position among the links a trace shows. */
export declare function traceIndex(chain: readonly Entry[], at: number): number;
/** Opens the next link beneath `run`. */
export declare function runBeneath(run: TraceRun): TraceRun;
/** hook 超时的哨兵。 */
export declare const TIMED_OUT: unique symbol;
export declare const CANCELLED: unique symbol;
/**
 * Why a hook's frame aborts when it settles without calling `next` (or, for a streaming hook or a `.catch`, when it
 * ran its course): its abandoned downstream stops.
 * Official: what the hook started itself runs on, "a hook's return included", so a
 * `$.process.spawn` stream ignores this reason and ends only with the loop, a real
 * `next.signal` abort (interrupt, budget) or the module.
 */
export declare const SETTLED_WITHOUT_NEXT: unique symbol;
/** `{ deny }` answers a hook gave itself (not the host's, not the engine's own refusals). */
export declare const HOOK_REFUSALS: WeakSet<object>;
/** A dispatch's core when its `CoreAnswers` says it does not answer the event: nothing is below the chain. */
export declare const BOTTOMLESS_CORES: WeakSet<object>;
/** Whether a dispatch's `{ deny }` is a hook's answer: official `$` words those `${plugin}: $.${op}: ${deny}`. */
export declare function isHookRefusal(result: EventResult): boolean;
/** Reasons a hook's `next.signal` aborted with that the hook threw: they pass up unchanged, through `$` too. */
export declare const PASSED_UP_ABORTS: WeakSet<object>;
/** Whether a rejection is an abort reason a hook passed up unchanged (official `$` rethrows it as it is). */
export declare function isPassedUpAbort(error: unknown): boolean;
/** Notes `raw` as a hook's refusal when the hook made it (a result passed up from beneath keeps its own mark). */
export declare function noteHookRefusal(raw: EventResult | undefined, fromBelow: EventResult | undefined): void;
/** Relays cancellation and, when requested, notifications that an upper hook settled the call. */
export declare function streamSignalOf(sources: readonly AbortSignal[], settledCalls?: boolean): AbortSignal;
/** How a run of a streaming hook ended: it returned, it threw, or it was cut (its signal, or a caller closing it). */
export type StreamEnd = 'returned' | 'threw' | 'cut';
/**
 * Fence each pull as well as the final result, without changing the stream engine's budget. Closed by its reader while
 * `source` waits at a chunk it yielded, it waits for `source` to close (its `finally` runs); otherwise it does not wait.
 */
export declare function streamWithSignal(source: AsyncGenerator<unknown, EventResult>, signal: AbortSignal, close?: (end: StreamEnd) => void, afterClose?: (end: StreamEnd) => void): HookStream<unknown, EventResult>;
export interface HookTimer {
    pause(): void;
    resume(): void;
    remaining(): number;
    charge(): () => void;
}
export interface HookFrame {
    readonly signal: AbortSignal;
    /** A stream may notify its hook that the link above settled before its own run is cut. */
    readonly cut?: AbortSignal;
    readonly dispatchId?: symbol;
    /** Directory captured when this dispatch began, also inherited by nested dispatches. */
    readonly cwd?: string;
    /** The turn the dispatch this hook frame belongs to holds (see `turnHeldOf`). */
    readonly turnHeld?: string;
    timer?: HookTimer;
    closed: boolean;
    /** A linger skip closes only next; the hook's own work and $ calls remain live. */
    nextClosed?: boolean;
    /**
     * The hook (or the `$` call) this frame stands for ended on its own: returned, threw, or its stream ran out,
     * not cut by a budget, an interrupt or an unregister. Official: "a call made after the hook returned (a later
     * timer, a continuation)" is made, so such a frame no longer refuses the `$` calls of what it left running;
     * only its own `next` stays closed.
     */
    ended?: boolean;
}
export declare const hookFrames: AsyncLocalStorage<readonly HookFrame[]>;
/**
 * Official events whose dispatch holds the turn while its hooks run (a `$` call that waits on the turn
 * would wait on itself): the tool, agent, send, prompt-building, command and config sites, `prompt.submit`,
 * and every `classic.*` but the session's own (`SessionStart`, `Setup`, `SessionEnd`).
 */
export declare const TURN_HOLDING_EVENTS: ReadonlySet<string>;
export declare const TURN_FREE_CLASSIC: ReadonlySet<string>;
/** Whether `event`'s dispatch holds the turn on its own (as in CC). */
export declare function holdsTurn(event: string): boolean;
/**
 * The turn a dispatch of `event` holds, raised beneath `frames`. Official: a dispatch the engine (or a call
 * outside any hook) raises holds the turn its event holds; one a hook raises holds what the dispatch of that
 * hook holds, so a `command.run` a `turn.complete` hook raises holds none. `prompt.submit` always holds its own.
 */
export declare function turnHeldOf(event: string, frames: readonly HookFrame[]): string | undefined;
/** The warning a hook whose `.catch` answered in its place leaves (official: it failed closed). */
export declare function failedClosedLine(plugin: string, thrown: ThrownReport, event: string): string;
/** A passed user hook is reported once for each passer and event during this registry's session. */
export declare function notePassedHook(notices: Set<string>, entry: Pick<Entry, 'plugin' | 'tier'>, event: EventName, by: string, log: (line: string, level: EngineLogLevel) => void): void;
/**
 * Chain entries a dispatch reaches through a bypassed registration (see `thrownReportOf`). Official: a
 * plugin's registrations whose pattern names the event nest outer to inner in registration order, and
 * one whose matcher does not take the input passes it straight to its `next`; so every entry of a plugin
 * whose outermost registration for the event is not in the chain is reached through that one.
 */
export declare const REACHED_VIA_BYPASS: WeakMap<readonly Entry[], ReadonlySet<Entry>>;
export declare function reachedViaBypass(eligible: readonly Entry[], chain: readonly Entry[]): ReadonlySet<Entry>;
/**
 * Whether a hook failed on an answer the site refused (`HookResultShapeError`). What a hook throws may be any
 * value: one whose check itself throws (a revoked proxy, a throwing prototype trap) is a plain throw, as the
 * official engine reads it, and must not turn the hook's skip into the dispatch's rejection.
 */
export declare function isShapeRefusal(error: unknown): boolean;
/**
 * An answer a hook constructs, as its site reads it, in the official order: settled (`settleHookResult`),
 * restored, then checked (a problem skips the hook). The `prompt.context` site restores each answer against
 * what the hook received and every answer from beneath (`below`), so it always carries `instructionFiles`
 * and `originMarkedPaths`; the `command.run` site carries the notes an answer from beneath left. An unchecked
 * hook's answer is not restored.
 */
export declare function siteAnswer(event: EventName, answer: unknown, input: EventInput, below: readonly EventResult[], unchecked: boolean, log: (line: string) => void): EventResult | undefined;
/** A command answer handed up unchanged still keeps the notes attached by every answer with its ref. */
export declare function carriedAnswer(event: EventName, answer: EventResult | undefined, below: readonly EventResult[], unchecked: boolean): EventResult | undefined;
/** Dispatches in flight that hold a turn → that turn. */
export declare const TURNS_HELD: Map<symbol, string>;
/** The hook frame a `$` call is made in (the innermost frame of a dispatch's hook), if any. */
export declare function callingHookFrame(): HookFrame | undefined;
/**
 * Whether a `$` call is made inside a hook (or what a hook left running), not from an element's handler or a
 * timer's callback. Official: a call made outside a hook leaves its plugin's hooks out of the chain it raises,
 * one made inside a hook leaves out only the hooks it is called from.
 */
export declare function isInHookFrame(): boolean;
/** The turn the dispatch of the calling hook holds (official `turnHeld`): `undefined` outside a hook. */
export declare function callerTurnHeld(): string | undefined;
export declare const FRAME_DENIAL = "Hook operation was cancelled or completed";
/** Recognises an engine-created frame refusal without reading a guest's error or prototype. */
export declare function isFrameDenialError(error: unknown): boolean;
/** Stream origins outlive active frames so delayed cleanup cannot re-enter its own registration. */
export declare const streamOrigins: AsyncLocalStorage<readonly Entry[]>;
/**
 * The hooks a nested dispatch leaves out: the calling hook and the hooks its `$` call came through. A hook that only
 * passed the event on with `next` stays reachable, so a lower hook's `$` call still meets the rules above it. The path
 * stays with the call after the hook settled; only a stream it opened and let go runs on without it.
 */
export declare function dollarPathOf(active: Set<Entry> | undefined): Set<Entry> | undefined;
/** `active` with the path a `$` call from `entry` came through. */
export declare function noteDollarPath(active: Set<Entry>, dispatched: ReadonlySet<Entry> | undefined, entry: Entry): Set<Entry>;
/** An upper hook answered this dispatch: nothing beneath starts for it, the tool included. */
export declare function settledAbove(dispatchId: symbol): boolean;
export declare function frameDenial(frames?: readonly HookFrame[]): string | undefined;
/**
 * What a frame opened beneath `frames` inherits from them: their aborts, none from a frame that ended, nor a hook's
 * settling without `next` (official: what a hook started runs on, "a hook's return included").
 */
export declare function ancestorSignals(frames: readonly HookFrame[], dispatchId?: symbol): AbortSignal[];
/** A hook's own `next` (or `next.to`) after its frame closed: refused even when the hook ended on its own. */
export declare function nextDenial(parents: readonly HookFrame[], own: HookFrame): string | undefined;
/**
 * Host-internal only: runs `fn` outside the caller's hook frames. Other ALS
 * (Session, tracing, etc.) is untouched. A timer/subscription's callback is
 * a new asynchronous operation, not a continuation of the hook that armed it,
 * so `$` calls inside must not inherit that hook's expired frame. Callers must
 * not expose this on the plugin `$` surface.
 */
export declare function runOutsideHookFrames<T>(fn: () => T): T;
/**
 * Host-only callback boundary; capture its owner's signal before scheduling it.
 *
 * By default what the operation leaves running is revoked once it returns. `endsLikeAHook` is for a plugin's own
 * callback (a `$.clock.after` / `$.clock.every` timer): it ends like a hook, so the `$` calls of the work it left
 * running are still made (official: "a call made after the hook returned (a later timer, a continuation)").
 */
export declare function withHostHookOperation<T>(operation: (signal: AbortSignal) => T | Promise<T>, signal?: AbortSignal, { endsLikeAHook }?: {
    readonly endsLikeAHook?: boolean;
}): Promise<T>;
/** Time in a downstream handler or $ capability is not the caller's work. */
export declare function withHookWait<T>(operation: () => Promise<T>): Promise<T>;
/** $.clock.sleep is deliberately charged, even beside an unawaited next(). */
export declare function withHookSleep<T>(operation: () => Promise<T>): Promise<T>;
/**
 * Host-internal only: never exposed on the plugin's $ surface.
 *
 * Pauses the hook budgets of every ancestor frame while the host does work the hook is not
 * charged for (a human answering, a subprocess, a model call). A failure here is an ordinary
 * rejection of that one `$` call, as the official API documents it: the hook may catch it,
 * or fail with its own throw and reach its registration `.catch`. It never marks the frame.
 */
export declare function withTrustedHostWait<T>(operation: (signal: AbortSignal) => Promise<T>, signal?: AbortSignal): Promise<T>;
/** Node 24 Timeout.refresh() resets the full duration; it cannot pause a budget.
 * Use clearTimeout/setTimeout with a single remaining-time owner instead.
 * Pause counts cover overlapping trusted waits on the same ancestor frame.
 */
export declare function withTimeout<T>(p: Promise<T>, ms: number, signal: AbortSignal): HookTimer & {
    raced: Promise<T | typeof TIMED_OUT | typeof CANCELLED>;
    cancel: () => void;
};
/** Every event reaches the hooks with an official `RenderSurface` (`upstreamSurfaceOf`). */
export declare function withUpstreamSurface(input: EventInput): EventInput;
/** Official `StreamingEventName`: a hook on one is an async generator (`hook-stream.ts`). */
export declare const STREAM_EVENTS: ReadonlySet<string>;
/** Whether each function a loader handed `on()` in place of a hook stands in for an async generator function. */
export declare const NOTED_FORMS: WeakMap<object, boolean>;
/**
 * A loader that hands `on()` (or `.catch()`) a function standing in for a hook it cannot pass as it is (a wrapper
 * around a function of the module's realm) notes here whether that hook is an async generator function, so that
 * `on()` reads the hook's form and not the wrapper's.
 */
export declare function noteHookForm(stand: object, isAsyncGenerator: boolean): void;
/**
 * A host that wraps a hook before handing it to `on()` (or `.catch()`) for its own bookkeeping notes that its wrapper
 * stands in for the form `hook` has, as `on()` would read it from `hook` itself.
 */
export declare function noteHookFormOf(stand: object, hook: unknown): void;
/**
 * Whether `fn` is an async generator function, as a loader noted it for its wrapper, or else as its own tag says
 * (official: `on()` reads the hook's form, and a plain `function`, a bound one included, is not the generator form).
 * Every loader that hands `on()` a wrapper notes the hook's form, so a function no one noted is read as itself.
 * `undefined` when it cannot be read at all (not a function, or its tag throws, as a revoked proxy's does).
 */
export declare function asyncGeneratorFormOf(fn: unknown): boolean | undefined;
/**
 * What is wrong with the form of a hook (or `.catch`) for `pattern`, in the official words: a streaming event named
 * as itself takes an async generator, any other pattern a function that is not one.
 */
export declare function hookFormProblem(pattern: Pattern, fn: unknown): string | undefined;
/**
 * Official `TraceOutcome` for a link that settled: `passed` when it handed back,
 * by reference, what its `next()` resolved to (or nothing); `returned` when its
 * own value stood. A hook in a realm hands back a copy, so only the engine's own
 * hooks can hand back the reference.
 */
export declare function outcomeOf(result: EventResult | undefined, downstream: EventResult | undefined): TraceOutcome;
/**
 * Official `ToolCheckResult.plugin` (newer than the vendored types):
 * set by the engine and pinned, whatever a hook writes there is dropped. An `ask` a hook answered,
 * rewording included, is its plugin's; one it hands up as it heard it keeps what it carried, so
 * core's own names none. The host lets only a person answer an ask that names a plugin.
 */
export declare function pinToolCheckAsker(answer: EventResult, heard: EventResult | undefined, plugin: string): EventResult;
//# sourceMappingURL=hook-context.d.ts.map