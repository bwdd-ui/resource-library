import { Effect } from 'effect';
export type SessionCatalogStage = 'startup' | 'product' | 'services' | 'createSession' | 'settings' | 'plugins' | 'pluginRegistry' | 'pluginLoad' | 'pluginCompose' | 'agents' | 'skills' | 'commands' | 'gather' | 'agentCommands' | 'productConfiguration' | 'skillOverrides' | 'cleanup';
export interface SessionCatalogTiming {
    readonly stage: SessionCatalogStage;
    readonly phase: 'start' | 'complete' | 'cancelled' | 'error';
    /** Random read-local correlation, unrelated to user input or filesystem paths. */
    readonly readId: number;
    readonly ordinal: number;
    readonly elapsedMs: number;
}
interface ReadDiagnostics {
    observer: (timing: SessionCatalogTiming) => void;
    signal?: AbortSignal;
    readId: number;
    ordinal: number;
}
export declare function withCatalogReadDiagnostics<A>(observer: ReadDiagnostics['observer'] | undefined, signal: AbortSignal | undefined, read: () => A): A;
export declare function measureCatalogRead<A>(stage: SessionCatalogStage, read: () => Promise<A>): Promise<A>;
export declare function measureCatalogEffect<A, E, R>(stage: SessionCatalogStage, read: Effect.Effect<A, E, R>): Effect.Effect<A, E, R>;
export {};
