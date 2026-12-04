import { HooksError } from './hooks-error';
/** A successful answer cancels abandoned descent without cancelling the hook's own work. */
export declare class SettledCall extends HooksError {
}
/**
 * Owns the latest descent and observes each settlement before plugin callbacks can subscribe. Rejection state
 * follows settlement order; recovery still replays the latest descent before the hook's callbacks run.
 */
export declare class HookContinuation<T> {
    pending?: Promise<T>;
    value?: T;
    rejection?: {
        readonly error: unknown;
    };
    readonly answers: T[];
    private done;
    private open;
    private resume?;
    /** A `next` this hook opened is still running, whichever one it was. */
    get inFlight(): boolean;
    follow(pending: Promise<T>): Promise<T>;
    /** Run now if descent settled, otherwise start inside its first settlement observer. */
    recover<R>(operation: () => Promise<R>): Promise<R>;
}
//# sourceMappingURL=hook-continuation.d.ts.map