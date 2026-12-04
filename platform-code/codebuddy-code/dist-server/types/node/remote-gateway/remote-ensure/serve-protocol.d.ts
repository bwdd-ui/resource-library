/**
 * Pure connection-scoped serve protocol for remote-host ensure.
 *
 * This module defines request, response, scanning and redaction contracts
 * only. It does not start a process, open a socket, touch the filesystem or
 * read process state.
 */
import type { AuthorizedRoot } from '../path-scope/path-scope-protocol';
import { type RemoteHostDiscovery } from '../remote-binding/target-address-discovery';
export declare const SERVE_REQUEST_MAX_BYTES: number;
export declare const SERVE_OUTPUT_MAX_BYTES: number;
/** Maximum diagnostic text carried across the SSH serve handshake. */
export declare const SERVE_DIAGNOSTIC_MAX_BYTES: number;
export declare const SERVE_READY_PREFIX = "CBC_REMOTE_READY";
export declare const SERVE_ERROR_PREFIX = "CBC_REMOTE_ERROR";
export declare const SERVE_TARGET_HOST_ID_MAX_BYTES = 256;
export declare const SERVE_TARGET_PROCESS_POLICY_MAX_TIMEOUT_MS: number;
export declare const SERVE_TARGET_PROCESS_POLICY_MAX_READ_BYTES: number;
export declare const SERVE_TARGET_PROCESS_POLICY_MAX_WRITE_BYTES: number;
export declare const SERVE_TARGET_PROCESS_POLICY_MAX_OUTPUT_BYTES: number;
export declare const SERVE_TARGET_PROCESS_POLICY_MAX_ENV_ALLOWLIST = 64;
export declare const MAX_SERVE_AUTHORIZED_ROOTS = 64;
export declare const SERVE_ERROR_CODES: readonly ["badRequest", "rootsInvalid", "gatewayStartFailed", "gatewayNotReady", "timeout", "unsupportedPlatform", "internal"];
export type ServeErrorCode = (typeof SERVE_ERROR_CODES)[number];
export type ServeRequestFailureReason = 'notString' | 'tooLarge' | 'missingNewline' | 'invalidJson' | 'duplicateField' | 'notObject' | 'unknownField' | 'missingField' | 'invalidSchemaVersion' | 'invalidRequestId' | 'invalidProductId' | 'invalidOwnershipId' | 'invalidRuntimeEpoch' | 'invalidAuthorizedRoots' | 'invalidTargetHostId' | 'invalidTargetProcessPolicy' | 'invalidOwnerProcess' | 'invalidStopOrphanDaemon';
export interface ServeRequest {
    readonly schemaVersion: 1;
    readonly requestId: string;
    readonly productId: string;
    readonly ownershipId: string;
    readonly runtimeEpoch: number;
    readonly authorizedRoots: readonly AuthorizedRoot[];
    /**
     * Stable logical identity of the target host, supplied only by the
     * authenticated attach path. Legacy requests omit both target fields.
     */
    readonly targetHostId?: string;
    /**
     * Frozen target-side process policy, supplied only by the authenticated
     * attach path. The HTTP process body never contributes identity or policy.
     */
    readonly targetProcessPolicy?: ServeTargetProcessPolicy;
    /**
     * Optional control-side owner identity. The target may use it only as an
     * orphan/owner-loss watchdog hint; it is never an authorization grant.
     */
    readonly ownerProcess?: {
        readonly pid: number;
        readonly startMarker: string;
    };
    /**
     * Explicit user intent to replace an unreusable target-side daemon.
     *
     * Without it the launcher fails closed when it finds a running daemon whose
     * metadata cannot be matched (`restartRequired:metadataUnavailable`), because
     * silently reusing or duplicating that process is worse than failing. With
     * it, the launcher may stop that process — but only after re-verifying its
     * process identity — and then start a fresh daemon.
     */
    readonly stopOrphanDaemon?: boolean;
    /**
     * Second, explicit confirmation for a daemon whose recorded process
     * identity is missing (installs written by an older controller).
     *
     * The launcher cannot rule out PID reuse in that case, so it still refuses
     * to signal the process unless the user confirms the force path. Callers
     * must only set it after showing the PID to the user.
     */
    readonly forceStopOrphanDaemon?: boolean;
}
export interface ServeTargetProcessPolicy {
    readonly executionEnvironment: AuthorizedRoot['executionEnvironment'];
    readonly envAllowlist: readonly string[];
    readonly maxTimeoutMs: number;
    readonly maxReadBytes: number;
    readonly maxWriteBytes: number;
    readonly outputMaxBytes: number;
}
export type ServeRequestParseResult = {
    readonly ok: true;
    readonly value: ServeRequest;
} | {
    readonly ok: false;
    readonly reason: ServeRequestFailureReason;
};
export interface ServeReady {
    readonly schemaVersion: 1;
    readonly requestId: string;
    readonly discovery: RemoteHostDiscovery;
    readonly credential: {
        readonly kind: 'gatewayPassword';
        readonly value: string;
    };
}
export interface ServeError {
    readonly schemaVersion: 1;
    readonly requestId?: string;
    readonly code: ServeErrorCode;
    readonly retryable: boolean;
    /** Bounded, redacted target diagnostic. Never contains authentication secrets. */
    readonly diagnostic?: string;
}
export type ServeReadyFailureReason = 'notString' | 'missingPrefix' | 'invalidJson' | 'duplicateField' | 'notObject' | 'unknownField' | 'missingField' | 'invalidSchemaVersion' | 'invalidRequestId' | 'invalidDiscovery' | 'invalidCredential';
export type ServeErrorFailureReason = 'notString' | 'missingPrefix' | 'invalidJson' | 'duplicateField' | 'notObject' | 'unknownField' | 'missingField' | 'invalidSchemaVersion' | 'invalidRequestId' | 'invalidCode' | 'invalidRetryable' | 'invalidDiagnostic';
export type ServeReadyParseResult = {
    readonly ok: true;
    readonly value: ServeReady;
} | {
    readonly ok: false;
    readonly reason: ServeReadyFailureReason;
};
export type ServeErrorParseResult = {
    readonly ok: true;
    readonly value: ServeError;
} | {
    readonly ok: false;
    readonly reason: ServeErrorFailureReason;
};
export interface ServeOutputExpectation {
    readonly requestId: string;
    readonly productId: string;
    readonly ownershipId: string;
    readonly runtimeEpoch: number;
}
export type ServeScanFailureReason = 'notString' | 'tooLarge' | 'ambiguous' | 'invalidRequestId' | 'invalidReady' | 'invalidError' | 'responseRequestIdMismatch' | 'invalidDiscovery' | 'invalidExpectation' | 'productMismatch' | 'ownershipMismatch' | 'runtimeEpochMismatch';
export type ServeScanResult = {
    readonly kind: 'ready';
    readonly discovery: RemoteHostDiscovery;
    readonly credential: string;
} | {
    readonly kind: 'error';
    readonly code: ServeErrorCode;
    readonly retryable: boolean;
    readonly diagnostic?: string;
} | {
    readonly kind: 'none';
} | {
    readonly kind: 'invalid';
    readonly reason: ServeScanFailureReason;
};
export declare function parseServeTargetProcessPolicy(value: unknown): ServeTargetProcessPolicy | undefined;
export declare function parseServeRequest(line: unknown): ServeRequestParseResult;
export declare function serializeServeRequest(value: unknown): string;
export declare function parseServeReadyLine(line: unknown): ServeReadyParseResult;
export declare function parseServeErrorLine(line: unknown): ServeErrorParseResult;
export declare function formatServeReadyLine(value: ServeReady): string;
export declare function formatServeErrorLine(value: ServeError): string;
export declare function scanServeOutput(text: string, expect: ServeOutputExpectation): ServeScanResult;
export declare function redactServeText(text: string, secrets?: readonly string[]): string;
/**
 * Normalize stderr before exposing it as a user-facing connection diagnostic.
 * This is deliberately stricter than `redactServeText`: target tools often
 * print `password=...`, bearer tokens, or shell control sequences even when
 * they did not receive the gateway credential through stdout.
 */
export declare function sanitizeServeDiagnostic(text: string, secrets?: readonly string[]): string | undefined;
