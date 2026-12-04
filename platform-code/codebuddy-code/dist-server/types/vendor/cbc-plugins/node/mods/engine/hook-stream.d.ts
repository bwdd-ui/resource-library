import { type EventInput, type EventResult, type HookFailure, type Origin, type Tier, type TraceEntry } from '../types/index';
import { type StreamNext, type StreamTraceScope } from './hook-stream-rules';
import { type ThrownReport } from './thrown-report';
import { type TierFloor } from './tier-floors';
/** Official `HookStream<C, R>`. */
export type HookStream<C, R> = AsyncGenerator<C, R> & {
    readonly result: Promise<R>;
};
/** What a `.catch` is told about the failure it answers for (official `Caught`'s fields). */
export interface StreamCaught {
    readonly error: HookFailure;
    readonly called: boolean;
}
/**
 * The clock a run's own time is kept on, as its `$` calls reach it: a wait on a `$` call stands it still (`pause` /
 * `resume`, counted), a `$.clock.sleep` is charged all the same (`charge`, released by what it returns).
 */
export interface RunClock {
    pause(): void;
    resume(): void;
    remaining(): number;
    charge(): () => void;
}
/**
 * One run of a hook (or of its `.catch`) the registry started: what it gave back (a generator, or a promise of its
 * answer), and how to run a step of it as its own code (its `$` calls do not re-enter it). Each run has its own
 * frame: a hook above may open the stream beneath, and so run this link, more than once.
 */
export interface StreamRun {
    readonly body: unknown;
    readonly enter: <T>(step: () => T) => T;
    /** Hands the run the clock its own time is kept on, so that its `$` calls find it. */
    readonly keepTimeOn?: (clock: RunClock) => void;
    /** Its linger ended: close its continuation without closing the generator left running. */
    readonly lingerExpired?: () => void;
    /**
     * Its budget (or grace) ran out: what it started is cut and its generator is asked to close. Absent when the
     * run has nothing to cut.
     */
    readonly expire?: () => void;
}
/**
 * One link of a streaming chain, as the registry selected it. `above`, where given: the signal the link above opened
 * this stream under, which aborts (with a `SettledCall`) once that link settled with the stream unread; what the run
 * is told through its `next.signal`, without cutting it.
 */
export interface StreamLink {
    readonly plugin: string;
    readonly tier: Tier;
    /** A snapshot may outlive an unregister; inactive links and their catches no longer run. */
    readonly active?: () => boolean;
    /** Tested on each run's input. A retained miss passes through, including its catch when the stream below rejects. */
    readonly matches?: (input: EventInput) => boolean;
    readonly run: (input: EventInput, next: StreamNext, above: AbortSignal | undefined, checkNext: (e: EventInput) => EventInput) => StreamRun;
    /**
     * Starts the registration's `.catch` for a failure of this hook; `undefined` when the dispatch no longer
     * asks it. Absent when the registration has none.
     */
    readonly catch?: (input: EventInput, caught: StreamCaught, next: StreamNext, above: AbortSignal | undefined, checkNext: (e: EventInput) => EventInput, settledNext: StreamNext) => StreamRun | undefined;
}
/** A hook of the chain that failed, as the chain reports it. */
export interface StreamFailure {
    readonly plugin: string;
    readonly kind: 'throw' | 'timeout';
    /** What it threw, as its skip reason reads it (a throw only). */
    readonly message?: string;
    /** What failed it is a chunk or a result the site cannot read (official: a skip of kind `shape`). */
    readonly shape?: true;
    /** Set when its `.catch` answered in its place: the failure as the `hook failed closed` warning reads it. */
    readonly caught?: ThrownReport;
}
export interface StreamChain {
    readonly event: string;
    readonly links: readonly StreamLink[];
    /** The bottom: the host's own stream for `e`, opened under `above` (as a link is; see `StreamLink`). */
    readonly core: (e: EventInput, above?: AbortSignal) => AsyncGenerator<unknown, EventResult>;
    /** No implementation lies beneath the plugins. Only a first-hop matcher failure then reaches the caller. */
    readonly bottomless?: boolean;
    /** A first-hop matcher rejection keeps precedence when no implementation can answer. */
    readonly matcherRejectedAtFirst?: true;
    /** The last entered hook still checks its next boundary when intervening matchers fail. */
    readonly beforeCore?: (input: EventInput) => void;
    readonly budgetMs: number;
    readonly origin: Origin;
    readonly trace: TraceEntry[];
    readonly floors?: readonly TierFloor[];
    readonly traceScope?: StreamTraceScope;
    readonly onFailure?: (failure: StreamFailure) => void;
    readonly freeze?: (e: EventInput) => EventInput;
    /** Engine diagnostics; a missing level is a warning about the plugin's stream use. */
    readonly log?: (line: string, level?: 'info' | 'warn' | 'error') => void;
    /** A hook a `next.to` passed: the reporter decides what the plugin's author hears, and how often. */
    readonly notePassed?: (link: {
        readonly plugin: string;
        readonly tier: Tier;
    }, by: string) => void;
}
/** Wraps a generator as a `HookStream`: `result` settles once it is read to its end. */
export declare function toHookStream<C, R>(source: AsyncGenerator<C, R>, freeze?: boolean): HookStream<C, R>;
/**
 * Runs the chain from link `idx`: the stream the link above (or the caller) reads. `above`: the signal the link above
 * opened it under (see `StreamLink`).
 */
export declare function runStream(chain: StreamChain, input: EventInput, idx?: number, above?: AbortSignal): HookStream<unknown, EventResult>;
//# sourceMappingURL=hook-stream.d.ts.map