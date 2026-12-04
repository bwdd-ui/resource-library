/**
 * CodeBuddy's provider-neutral computer contract.
 *
 * This is deliberately a leaf contract: Agent Home, the agent runtime, Web UI,
 * and CodeBuddy Desktop may all refer to a computer session without importing
 * one another's implementation. A provider must report unsupported operations
 * explicitly; callers must never infer cloud/local behavior from a session id.
 */
export declare const COMPUTER_PROVIDER_PROTOCOL: 1;
export type ComputerKind = 'cloud' | 'local';
export type LocalComputerMode = 'local-workspace' | 'local-browser' | 'local-desktop';
export type ComputerSessionStatus = 'active' | 'closed' | 'lost';
export type ConnectedComputerHostKind = 'local-desktop' | 'remote-desktop' | 'browser-host' | 'workspace-host';
export type ConnectedComputerStatus = 'disconnected' | 'connecting' | 'connected' | 'busy' | 'offline' | 'revoked';
export type ComputerOperationRequestStatus = 'accepted' | 'running' | 'completed' | 'failed' | 'cancelled' | 'late';
export interface ComputerCapabilities {
    screenshot: boolean;
    mouse: boolean;
    keyboard: boolean;
    clipboard: boolean;
    browser: boolean;
    filesystem: boolean;
    shell: boolean;
    processes: boolean;
    artifacts: boolean;
}
export interface ComputerSession {
    protocol: typeof COMPUTER_PROVIDER_PROTOCOL;
    id: string;
    providerId: string;
    kind: ComputerKind;
    mode: LocalComputerMode;
    ownerAgentId?: string;
    ownerMainAgentId?: string;
    channelId?: string;
    createdAt: number;
    lastActivityAt: number;
    status: ComputerSessionStatus;
    capabilities: ComputerCapabilities;
    /**
     * Screen Recording for this process's screencapture. Present on desktop
     * sessions. `responsibleProcess` is the app macOS bills for the capture
     * (the host that launched this process, not Cua Driver).
     */
    screenRecording?: {
        granted: boolean;
        responsibleProcess: string;
    };
    artifactRoot: string;
    reconnectToken: string;
    /** Registry identity; absent only for legacy provider sessions. */
    computerId?: string;
    deviceId?: string;
    connectionGeneration?: string;
}
export interface CreateComputerSessionInput {
    mode: LocalComputerMode;
    ownerAgentId?: string;
    ownerMainAgentId?: string;
    channelId?: string;
}
export interface ComputerOperationResult {
    sessionId: string;
    operation: string;
    requestId?: string;
    computerId?: string;
    providerId?: string;
    status?: 'accepted' | 'running' | 'completed' | 'failed' | 'cancelled' | 'late' | 'unsupported' | 'offline';
    createdAt?: number;
    completedAt?: number;
    artifactRefs?: string[];
    [key: string]: unknown;
}
/** Browser-safe durable view of a connected execution host. */
export interface ConnectedComputer {
    computerId: string;
    deviceId: string;
    displayName?: string;
    hostKind: ConnectedComputerHostKind;
    platform?: string;
    providerId: string;
    capabilities: string[];
    /** Monotonic host handshake identity; changes when a host renegotiates capabilities. */
    capabilityGeneration?: string;
    capabilitiesUpdatedAt?: number;
    status: ConnectedComputerStatus;
    connectionGeneration: string;
    lastSeenAt?: number;
    sessionId?: string;
    controlLeaseId?: string;
    ownerMainAgentId?: string;
    ownerAgentId?: string;
    roomId?: string;
    channelId?: string;
    taskId?: string;
    createdAt: number;
    updatedAt: number;
    deletedAt?: number;
}
/** Single-writer lease for keyboard/mouse/process and other mutating actions. */
export interface ComputerControlLease {
    leaseId: string;
    computerId: string;
    ownerAgentId: string;
    ownerMainAgentId: string;
    sessionId: string;
    taskId?: string;
    turnId?: string;
    generation: string;
    acquiredAt: number;
    expiresAt: number;
    lastHeartbeatAt: number;
}
/** Durable operation envelope used to recover late results after a daemon restart. */
export interface ComputerOperationRequest {
    requestId: string;
    idempotencyKey: string;
    computerId: string;
    /** Provider selected at acceptance time; never inferred from a later session lookup. */
    providerId: string;
    sessionId: string;
    ownerAgentId: string;
    ownerMainAgentId: string;
    channelId?: string;
    roomId?: string;
    taskId?: string;
    turnId?: string;
    /** Control lease held while a mutating operation is accepted. */
    leaseId?: string;
    /** Retry lineage, when a caller deliberately starts another attempt. */
    parentRequestId?: string;
    attempt?: number;
    /** Provider adapter payload retained for a durable bridge queue. */
    bridgePayload?: Record<string, unknown>;
    /** Adapter claim/ack metadata; absent for synchronous local providers. */
    claimToken?: string;
    claimedAt?: number;
    claimedBy?: string;
    acknowledgedAt?: number;
    generation: string;
    operation: string;
    status: ComputerOperationRequestStatus;
    createdAt: number;
    updatedAt: number;
    completedAt?: number;
    cancelRequestedAt?: number;
    errorCode?: string;
    resultRef?: string;
    /** Opaque browser-safe artifact handles produced by the provider. */
    artifactRefs?: string[];
    /** Ephemeral response metadata; persisted rows omit this flag. */
    replayed?: boolean;
}
export interface ScreenshotInput {
    sessionId: string;
    displayId?: number;
    /** Longest edge in pixels. Clamped to 480–1280. Default 1280. */
    maxDimension?: number;
    /** JPEG quality. Clamped to 40–85. Default 75. */
    quality?: number;
}
export type MouseInput = {
    sessionId: string;
    action: 'left_click' | 'right_click' | 'middle_click' | 'double_click' | 'triple_click' | 'mouse_move';
    coordinate: [number, number];
} | {
    sessionId: string;
    action: 'left_click_drag';
    startCoordinate: [number, number];
    coordinate: [number, number];
} | {
    sessionId: string;
    action: 'scroll';
    coordinate: [number, number];
    direction: 'up' | 'down' | 'left' | 'right';
    amount?: number;
};
export type KeyboardInput = {
    sessionId: string;
    action: 'type' | 'key';
    text: string;
} | {
    sessionId: string;
    action: 'hold_key';
    text: string;
    duration: number;
} | {
    sessionId: string;
    action: 'wait';
    duration: number;
};
/** Shown to the model when a keyboard payload does not match KeyboardInput. */
export declare const KEYBOARD_INPUT_SHAPE = "keyboard is { action: \"type\" | \"key\", text } or { action: \"hold_key\", text, duration } or { action: \"wait\", duration }. A shortcut is action \"key\" and text \"cmd+space\". There is no hotkey, press, combo, or keys field.";
export declare function keyboardOperation(input: {
    action?: unknown;
    text?: unknown;
    duration?: unknown;
}): {
    action: 'type';
    text: string;
} | {
    action: 'key';
    text: string;
} | {
    action: 'hold_key';
    text: string;
    duration: number;
} | {
    action: 'wait';
    duration: number;
};
export interface ClipboardInput {
    sessionId: string;
    action: 'read' | 'write';
    text?: string;
}
export interface BrowserSession {
    sessionId: string;
    status: 'active' | 'closed';
    url?: string;
}
export interface BrowserActionInput {
    sessionId: string;
    action: string;
    [key: string]: unknown;
}
export interface FileResult {
    sessionId: string;
    path: string;
    content?: string;
    bytes?: number;
}
export interface FileListResult {
    sessionId: string;
    path: string;
    entries: Array<{
        name: string;
        kind: 'file' | 'directory';
        size?: number;
    }>;
}
export interface ShellInput {
    sessionId: string;
    command: string;
    cwd?: string;
    timeoutMs?: number;
    env?: Record<string, string>;
}
export interface ShellResult {
    sessionId: string;
    command: string;
    cwd: string;
    stdout: string;
    stderr: string;
    exitCode: number | null;
    signal?: string;
}
export interface ProcessInput {
    sessionId: string;
    action: 'list' | 'kill';
    pid?: number;
    signal?: string;
}
export interface ProcessResult {
    sessionId: string;
    processes: Array<{
        pid: number;
        command: string;
        state?: string;
    }>;
    killed?: boolean;
}
export interface ArtifactResult {
    sessionId: string;
    path: string;
    name: string;
    size: number;
}
export declare class ComputerProviderError extends Error {
    readonly code: 'unsupported' | 'not-found' | 'closed' | 'invalid' | 'busy' | 'offline' | 'revoked' | 'expired';
    constructor(code: 'unsupported' | 'not-found' | 'closed' | 'invalid' | 'busy' | 'offline' | 'revoked' | 'expired', message: string);
}
export interface ComputerProvider {
    readonly providerId: string;
    readonly kind: ComputerKind;
    readonly capabilities: ComputerCapabilities;
    createSession(input: CreateComputerSessionInput): Promise<ComputerSession>;
    getSession(sessionId: string): Promise<ComputerSession>;
    reconnect(sessionId: string, reconnectToken: string): Promise<ComputerSession>;
    closeSession(sessionId: string): Promise<void>;
    screenshot(input: ScreenshotInput): Promise<ComputerOperationResult>;
    mouse(input: MouseInput): Promise<ComputerOperationResult>;
    keyboard(input: KeyboardInput): Promise<ComputerOperationResult>;
    clipboard(input: ClipboardInput): Promise<{
        sessionId: string;
        text: string;
    }>;
    openBrowser(input: {
        sessionId: string;
        url?: string;
    }): Promise<BrowserSession>;
    browserAction(input: BrowserActionInput): Promise<unknown>;
    readFile(input: {
        sessionId: string;
        path: string;
    }): Promise<FileResult>;
    writeFile(input: {
        sessionId: string;
        path: string;
        content: string;
    }): Promise<FileResult>;
    listFiles(input: {
        sessionId: string;
        path?: string;
    }): Promise<FileListResult>;
    shell(input: ShellInput): Promise<ShellResult>;
    processes(input: ProcessInput): Promise<ProcessResult>;
    collectArtifact(input: {
        sessionId: string;
        path: string;
        name?: string;
    }): Promise<ArtifactResult>;
}
//# sourceMappingURL=computer-provider.d.ts.map