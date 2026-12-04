import type { AsyncLocalStorage } from 'node:async_hooks';
import type { EngineInterface, EventInput, EventName, EventResult } from '../types';
import { type CoreAnswers, type CoreHandler, type DispatchOptions, type EngineLogLevel, type Entry, type HookFailureReporter } from './hook-context';
import { type HookStream } from './hook-stream';
export interface StreamDispatchHost {
    readonly lifetime?: AbortSignal;
    readonly activeEntries: AsyncLocalStorage<Set<Entry>>;
    readonly reportFailure?: HookFailureReporter;
    currentPreparation(): unknown;
    dispatchEntries(): readonly Entry[];
    engineOf(plugin: string): EngineInterface;
    engineLog(line: string, level?: EngineLogLevel): void;
    nextSignalOf(signal: AbortSignal): AbortSignal;
    watchOverrun(pending: PromiseLike<unknown>, entry: Entry, event: EventName): void;
    reportPassed(entry: Pick<Entry, 'plugin' | 'tier'>, event: EventName, by: string): void;
    /** The directory the dispatch started in: relative `$.fs.*` paths and nested dispatches keep it; `$.session.cwd()` and `$.process.*` read the live one. */
    readonly cwd?: string;
    coreHandler: CoreHandler;
    readonly coreAnswers?: CoreAnswers;
}
/** Stream cancellation separates host fencing from a reader's notification to release its source. */
export interface StreamDispatchOptions extends DispatchOptions {
    readonly coreStream?: (e: EventInput) => AsyncGenerator<unknown, EventResult>;
    readonly releaseSignal?: AbortSignal;
}
/** Adapts registered hooks to the stream engine with one frame for each run. */
export declare function dispatchHookStream(host: StreamDispatchHost, event: EventName, input: EventInput, options?: StreamDispatchOptions): HookStream<unknown, EventResult>;
//# sourceMappingURL=hook-stream-dispatch.d.ts.map