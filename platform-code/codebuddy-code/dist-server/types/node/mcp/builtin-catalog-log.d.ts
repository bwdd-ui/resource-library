import type { Logger } from '@celljs/core';
/** Hosts opt in their own servers to request and directory diagnostics. */
export declare function shouldTraceMcpServer(name: string): boolean;
export declare function logMcpCatalog(logger: Pick<Logger, 'info'>, server: string, sessionId: string | undefined, phase: string, fields?: Record<string, unknown>): void;
/** Reconcile declared bare names with the actual underlying tools, including cached reads. */
export declare function logBuiltinCatalog(logger: Pick<Logger, 'info' | 'warn'>, server: string, sessionId: string | undefined, builtinSet: ReadonlySet<string>, tools: readonly {
    name: string;
}[]): void;
