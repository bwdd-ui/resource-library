import type { ExecutionEnvironment, HostId } from './contract';
export declare class InvalidIdentityPartError extends Error {
    constructor(fieldName: string);
}
export declare class InvalidIdentityPartTypeError extends Error {
    constructor(fieldName: string);
}
/**
 * Validate a stable host id and reject missing or invalid values.
 *
 * There is intentionally no local-host fallback. A caller that forgot to pass
 * a host identity gets an error instead of accidentally addressing the local
 * machine.
 */
export declare function assertHostId(value: unknown, fieldName?: string): HostId;
export declare function assertIdentityPart(value: unknown, fieldName: string): string;
export declare function assertExecutionEnvironment(value: unknown, fieldName?: string): ExecutionEnvironment;
/**
 * Encode a tuple without relying on a raw separator.
 *
 * Every part is prefixed by its UTF-16 code-unit length. The tuple itself is
 * also prefixed by its length. That makes the encoding injective even when a
 * part contains a colon, another part's characters, or arbitrary Unicode.
 *
 * Empty strings are encoded as `0:`. Unicode is preserved as supplied; no
 * normalization, case folding or escaping is applied.
 */
export declare function encodeIdentityTuple(parts: readonly string[]): string;
export declare function executionEnvironmentKey(environment: ExecutionEnvironment): string;
