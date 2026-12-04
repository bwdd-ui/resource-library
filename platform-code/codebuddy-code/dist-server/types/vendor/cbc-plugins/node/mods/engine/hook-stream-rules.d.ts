import type { EventInput, EventResult, NextBudget, Tier, TraceEntry } from '../types';
import type { HookStream, RunClock, StreamChain, StreamLink } from './hook-stream';
import { type TierFloor } from './tier-floors';
/**
 * What one link has seen come up from beneath and has sent on, across its hook and its `.catch`. A streaming site's
 * chunk rules read it: a chunk object that came up from beneath passes on as it came (its shape is not checked
 * again), and some things may be sent once only.
 */
export declare class LinkLedger {
    /** Chunk objects that came up from beneath. */
    private readonly cameUp;
    /** For each numeric `ref` a chunk came up under, the kind it last came up as. */
    private readonly refKinds;
    /** What was sent on that may be sent once, by what it is (an engine chunk's ref, a tool id). */
    private readonly sentOnce;
    /** Notes a chunk that came up from beneath. */
    arrived(chunk: unknown): void;
    /** Whether `chunk` is an object that came up from beneath. */
    isFromBeneath(chunk: unknown): boolean;
    /** The kind a chunk with this `ref` last came up as, if any did. */
    kindUnder(ref: number): string | undefined;
    /** Takes `key` as sent under `what`: false (and nothing changes) when it was sent before. */
    sendOnce(what: 'engine ref' | 'tool id', key: unknown): boolean;
}
/** How a streaming site reads what a hook of a checked tier hands on (the texts are the official ones). */
interface StreamSiteRules {
    /** What is wrong with a chunk the link sends on, read against its ledger; a chunk that may go on is taken there. */
    readonly chunk: (chunk: unknown, ledger: LinkLedger) => string | undefined;
    /** What is wrong with a result a hook returned for the step it `received`. */
    readonly result: (value: unknown, received: EventInput) => string | undefined;
    /** The argument of a hook's `next(e)` restored against what it `received`, and what is wrong with it. */
    readonly argument?: (passed: unknown, received: EventInput) => {
        readonly passed: unknown;
        readonly problem?: string;
    };
    /** A hook's budget starts whole again with each of its pieces and each chunk read from beneath. */
    readonly rearmsOnPull?: true;
}
export declare const STREAM_SITES: Readonly<Record<string, StreamSiteRules>>;
/** The tier whose hooks the site does not check: the engine's own. A plugin's are checked, whatever its tier. */
export declare const UNCHECKED_TIER: Tier;
/** Selects the next link, retaining missed registrations once their plugin or a link above has entered. */
export declare function selectStreamLink(chain: StreamChain, input: EventInput, index: number): {
    readonly chain: StreamChain;
    readonly index: number;
    readonly link?: StreamLink;
    readonly missed: boolean;
};
/** A next stream and the latest continuation opened while it runs. */
export interface StreamTraceScope {
    latest?: StreamTraceScope;
}
/** Records each row once; a next getter selects its latest branch without accumulating older streams. */
export declare function recordStreamTrace(chain: StreamChain, row: TraceEntry): void;
/** The stream engine's continuation metadata, carried through the registry's frame wrapper. */
export type StreamNext = ((e: EventInput) => HookStream<unknown, EventResult>) & {
    readonly to: (e: EventInput, ...tiers: readonly unknown[]) => HookStream<unknown, EventResult>;
    readonly trace: readonly TraceEntry[];
    readonly budget: NextBudget;
};
/** Gives a hook or catch the same tier floors, trace branch and own clock as its continuation. */
export declare function streamNext(call: (e: EventInput, floors: readonly TierFloor[]) => HookStream<unknown, EventResult>, chain: StreamChain, link: StreamLink, budget: () => NextBudget, latest: () => StreamTraceScope | undefined): StreamNext;
/** Records the host stream, including a rejection or an early reader close. */
export declare function coreStreamFrom(chain: StreamChain, input: EventInput, index: number, above?: AbortSignal): AsyncGenerator<unknown, EventResult>;
/** Whether a hook handed back an iterator rather than a plain answer. */
export declare function isAsyncIterator(value: unknown): value is AsyncIterator<unknown, unknown>;
/** Waits for what `close` starts to settle, `ms` at most; how it settles is not this wait's. */
export declare function settleWithin(close: () => PromiseLike<unknown>, ms: number): Promise<void>;
export declare const BUDGET_SPENT: unique symbol;
/** A link the link above settled without reading on spent the own time it had left to settle. */
export declare const LINGER_SPENT: unique symbol;
/**
 * A link's own time against its budget. It runs while one of the link's pieces runs and neither a pull from beneath
 * nor a `$` call of the link's is in flight (a `$.clock.sleep` runs it all the same), and runs out only when its
 * timer fires. Once the link above settled without reading on (`linger`), the same own time also counts down what
 * the link has left to settle.
 */
export declare class OwnClock {
    private readonly budgetMs;
    private left;
    private spent;
    private since;
    private pieces;
    private pulls;
    private waits;
    private charges;
    private timer;
    /** What the armed timer counts down: the budget, or the time left to settle. */
    private counting;
    /** The own time left to settle, once the link above settled without reading on. */
    private lingerLeft;
    private stopped;
    private ranOut;
    /** What the clock ran out of. */
    private spentWith;
    /** Rejects the piece in flight when the clock runs out. */
    private cut;
    constructor(budgetMs: number);
    /**
     * Runs a piece of the link's own code; it rejects with `BUDGET_SPENT` (or `LINGER_SPENT`) when the clock runs out
     * first.
     */
    own<T>(piece: () => T | PromiseLike<T>): Promise<T>;
    /** Waits on the stream beneath: while it does, a piece of the link's that is running is not spending its time. */
    away<T>(pull: () => Promise<T>): Promise<T>;
    /** The whole budget again. */
    rearm(): void;
    /** The link above settled without reading on: `ms` more of the link's own time and it has not settled in time. */
    linger(ms: number): void;
    /** The link is done with this clock: it never runs out after this. */
    stop(): void;
    /** The link's own time so far. */
    ms(): number;
    /** A fresh reading of this run's own budget; a non-positive budget is unmetered. */
    reading(): NextBudget;
    /** This clock as the link's `$` calls reach it. */
    forRun(): RunClock;
    private update;
    private halt;
    private runOut;
}
export {};
//# sourceMappingURL=hook-stream-rules.d.ts.map