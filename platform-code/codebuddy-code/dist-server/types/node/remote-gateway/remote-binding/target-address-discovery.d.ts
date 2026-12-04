/**
 * Strict parser and binding check for the single-JSON discovery document that
 * a remote CBC host prints from its (future) `remote-host ensure --json`
 * contract.
 *
 * Rules enforced here:
 * - the ENTIRE input must be exactly one JSON value, at most 64 KiB. Whitespace
 *   around it and inside it is only formatting, so a pretty-printed (indented,
 *   multi-line) document is the same single value and is accepted. Any text
 *   before or after the value (a banner, a log line, trailing garbage) and any
 *   second value (two documents side by side, NDJSON) is rejected as
 *   `invalidJson`. The rule is "no extra text, no second value", not "one
 *   line": a line-count rule would reject legitimate pretty output while still
 *   being fooled by a minified second document on the same line;
 * - a closed schema: unknown fields (including URL / userinfo / redirect style
 *   fields) are rejected, never ignored;
 * - the endpoint is a literal loopback address (`127.0.0.1` or `::1`) plus an
 *   explicit port in 1..65535. Hostnames such as `localhost`, URLs, userinfo
 *   and non-loopback IPs are rejected; the port is never guessed or defaulted;
 * - parsing never throws: every failure is a `{ ok: false, reason }` result,
 *   and the reason never echoes the raw input.
 *
 * This module contains no I/O, no environment access and no secrets.
 */
export declare const DISCOVERY_MAX_BYTES: number;
export declare const DISCOVERY_PLATFORMS: readonly ["macos", "linux", "windows"];
export declare const DISCOVERY_ARCHS: readonly ["x64", "arm64"];
export declare const DISCOVERY_STATES: readonly ["alive", "ready", "busy"];
export declare const DISCOVERY_LOOPBACK_HOSTS: readonly ["127.0.0.1", "::1"];
export type DiscoveryPlatform = (typeof DISCOVERY_PLATFORMS)[number];
export type DiscoveryArch = (typeof DISCOVERY_ARCHS)[number];
export type DiscoveryState = (typeof DISCOVERY_STATES)[number];
export type DiscoveryLoopbackHost = (typeof DISCOVERY_LOOPBACK_HOSTS)[number];
export interface RemoteHostDiscovery {
    readonly schemaVersion: 1;
    readonly installedVersion: string | null;
    readonly runningVersion: string | null;
    readonly productId: string;
    readonly platform: DiscoveryPlatform;
    readonly arch: DiscoveryArch;
    readonly ownershipId: string;
    readonly runtimeEpoch: number;
    readonly port: number;
    readonly host: DiscoveryLoopbackHost;
    readonly apiMin: number;
    readonly apiMax: number;
    readonly state: DiscoveryState;
}
export type DiscoveryParseFailureReason = 'notString' | 'tooLarge' | 'invalidJson' | 'notObject' | 'unknownField' | 'missingField' | 'invalidSchemaVersion' | 'invalidInstalledVersion' | 'invalidRunningVersion' | 'invalidProductId' | 'invalidPlatform' | 'invalidArch' | 'invalidOwnershipId' | 'invalidRuntimeEpoch' | 'invalidPort' | 'invalidHost' | 'invalidApiRange' | 'invalidState';
export type DiscoveryParseResult = {
    readonly ok: true;
    readonly value: RemoteHostDiscovery;
} | {
    readonly ok: false;
    readonly reason: DiscoveryParseFailureReason;
};
export type DiscoveryBindingFailureReason = 'productMismatch' | 'ownershipMismatch' | 'invalidExpectation';
export type DiscoveryBindingResult = {
    readonly ok: true;
} | {
    readonly ok: false;
    readonly reason: DiscoveryBindingFailureReason;
};
export interface DiscoveryBindingExpectation {
    readonly productId: string;
    /** When omitted, ownership is not checked (first contact before an id is recorded). */
    readonly ownershipId?: string;
}
export declare function parseRemoteHostDiscovery(raw: string): DiscoveryParseResult;
export declare function validateDiscoveryBinding(discovery: RemoteHostDiscovery, expected: DiscoveryBindingExpectation): DiscoveryBindingResult;
