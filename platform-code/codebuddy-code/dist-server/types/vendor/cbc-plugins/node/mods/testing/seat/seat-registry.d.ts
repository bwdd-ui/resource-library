import type { HookStream } from '../../engine/hook-stream';
import { HooksRegistry } from '../../engine/hooks-registry';
import { type EventInput, type EventName, type EventResult, type RegisteredMod } from '../../types';
export interface WorkInFlight {
    readonly acting: number;
    readonly epoch: number;
}
/** 时钟事件：`clock.now` / `clock.sleep` / `clock.after` / `clock.every`。 */
export declare function isClockEvent(event: string): boolean;
type DispatchOptions = Parameters<HooksRegistry['dispatch']>[2];
type StreamOptions = Parameters<HooksRegistry['dispatchStream']>[2];
export declare class SeatRegistry extends HooksRegistry {
    private acting;
    private epoch;
    /** 飞行中的分发总数（含时钟），只供 `whenIdle`。 */
    private running;
    private idle;
    private ended;
    private endReason;
    /** 下一次 `dispatchStream` 是 `dispatch` 同步转交来的（不再计一次）。 */
    private delegating;
    private readonly appends;
    /** 注册过的 hooks module，按 plugin 名。 */
    private readonly modules;
    private loadOrder;
    /** seat 关闭后已卸掉的 plugin。 */
    private readonly unloaded;
    private readonly unloadListeners;
    /** CC 给每个 hooks module 的环境编号（整个文件递增）。 */
    private readonly environments;
    /** 此刻在跑的注册（hook 或它的 `.catch`，连同它留下还在跑的工作）：从这里发起的派发不回到它们。 */
    private readonly runningRegistrations;
    /** 这次分发的 hop 成员（plugin 名，按链的顺序）：`hopNameOf` 据此给 hop 起名。 */
    private readonly hopMembers;
    /** Aborted when the seat closes: what its hooks read as `next.signal` (they are not cut; see `abortHooks`). */
    private readonly closing;
    /**
     * Official: closing a seat aborts it. Every hook reads `next.signal` aborted with `reason` (a mock clock's held
     * wait rejects with it), but a hook still running is not cut: what it answers still reaches its caller.
     */
    abortHooks(reason: unknown): void;
    /** Aborted with `abortHooks`'s reason once the seat closes. */
    get closingSignal(): AbortSignal;
    protected nextSignalOf(frameSignal: AbortSignal): AbortSignal;
    /**
     * Official: a seat's hooks all run in its realm, one hop per dispatch, named wherever in it a refusal arises by
     * every plugin with a registration for the event (its matcher aside), once each, in chain order, joined with `+`.
     * The hidden tool-call core is not a plugin of the test and is left out. `plugins` (the chain as matched) names
     * the hop only for a dispatch this registry did not start itself.
     */
    protected hopNameOf(plugins: readonly string[]): string;
    workInFlight(): WorkInFlight;
    /** 某个 uuid 的 `session.append` 被引擎分发时的原始入参。 */
    raisedAppend(uuid: string): EventInput | undefined;
    /**
     * seat 已关：之后计数恒为 0，新的分发以 `reason` 拒绝；各模块移出加载之列，此刻没被分发占着的立刻卸掉，
     * 其余退役到占着它的分发都落定。
     */
    end(reason?: unknown): void;
    /** 记下 CC 给这个 plugin 的 hooks module 的环境编号（卸掉之后拒绝文本的主语）。 */
    setEnvironmentId(plugin: string, id: number): void;
    /** seat 关闭后某个模块卸掉时调用 `fn(plugin)`（每个模块一次）。 */
    whenUnloaded(fn: (plugin: string) => void): void;
    /**
     * 注册时记下每条注册的模式与 matcher；hook 与它的 `.catch` 包一层，跑着时把这条注册记为在跑；`.catch` 另在
     * seat 开始关闭后不再被问。
     */
    register(mod: RegisteredMod, signal?: AbortSignal): void | Promise<void>;
    /** 脱开 hook 的操作（元素处理函数、计时器回调）也不带着在跑的注册（同 registry 清掉它自己的那份）。 */
    runOutsideHooks<T>(operation: () => T): T;
    /** 飞行中的分发都结束后（现在就没有时立即）调用 `fn`，只一次。 */
    whenIdle(fn: () => void): void;
    /** 卸载之后：丢掉记下的入参。 */
    release(): void;
    assertPluginOperation(plugin: string, signal: AbortSignal): void;
    /** seat 关闭后 plugin 在 `$` 上的调用：退役中以 plugin 名、卸掉之后（或不是加载过的模块）以环境编号为主语拒绝。 */
    private refusalOf;
    /** 卸掉一个模块（只一次），通知订阅者。 */
    private unloadModule;
    /**
     * 这次分发的链：按链的顺序（tier 由外到内，同 tier 按加载序）列出有注册命中 `event` 的模块与这些注册
     * （同 registry 挑链的过滤，正在跑的注册不算；matcher 不看）。
     */
    private chainOf;
    /** 这次分发占住 `members`，返回放开（只一次）：放开时 seat 已关、不再被占的模块随之卸掉。 */
    private hold;
    /**
     * `ui.press` / `ui.input` / `ui.select` 的链底（`coreResult`）跑画出元素的模块（`input.plugin`）里的处理函数：
     * 链底跑着的时候占住那个模块，处理函数落定才放开。
     */
    private withElementHandlerHeld;
    /**
     * CC 测试自己的 hooks 替引擎作答（`answersForEngine`）：`tool.check` 答案只 settle、不钉 plugin，
     * 所以 `decider: 'person'` 的 `plugin: ''` 原样留在 `$.tool.check` 的结果里（API-ALIGNMENT V7）。
     */
    protected toolCheckAnswerOf(answer: EventResult, heard: EventResult | undefined, plugin: string): EventResult;
    dispatch(event: EventName, input: EventInput, options?: DispatchOptions): Promise<EventResult>;
    dispatchStream(event: EventName, input: EventInput, options?: StreamOptions): HookStream<unknown, EventResult>;
    /** 记一次分发开始（并占住它的模块），返回它的结束（只调一次）。 */
    private begin;
    private noteAppend;
}
export {};
//# sourceMappingURL=seat-registry.d.ts.map