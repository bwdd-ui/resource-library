import type { AsyncLocalStorage } from 'node:async_hooks';
import type { EngineInterface, EventInput, EventName, EventResult, Origin } from '../types';
import { type DispatchOptions, type EngineLogLevel, type Entry, type HookFailureReporter, type TraceRun } from './hook-context';
import { type TierFloor } from './tier-floors';
export interface HookCallHost {
    readonly activeEntries: AsyncLocalStorage<Set<Entry>>;
    /** The hooks this dispatch's `$` call came through. */
    readonly dollarPath?: ReadonlySet<Entry>;
    readonly reportFailure?: HookFailureReporter;
    readonly cwd?: string;
    engineOf(plugin: string): EngineInterface;
    engineLog(line: string, level?: EngineLogLevel): void;
    nextSignalOf(signal: AbortSignal): AbortSignal;
    hopNameOf(plugins: readonly string[], at: number): string;
    watchOverrun(pending: PromiseLike<unknown>, entry: Entry, event: EventName): void;
    raisedInput(event: EventName, input: EventInput): EventInput;
    toolCheckAnswerOf(answer: EventResult, heard: EventResult | undefined, plugin: string): EventResult;
    reportPassed(entry: Entry, event: EventName, by: string): void;
}
/** Runs one non-stream hook and recovers with the continuation it already opened. */
export declare function runHookCall(host: HookCallHost, chain: readonly Entry[], event: EventName, input: EventInput, core: (e: EventInput) => EventResult | Promise<EventResult>, idx: number, run: TraceRun, budgetMs: number, origin: Origin, dispatchId?: symbol, normalize?: DispatchOptions['normalize'], onFailure?: HookFailureReporter, nextResultFor?: DispatchOptions['nextResultFor'], entering?: (last: boolean, chain: readonly Entry[]) => void, floors?: readonly TierFloor[]): Promise<EventResult>;
//# sourceMappingURL=hook-call.d.ts.map