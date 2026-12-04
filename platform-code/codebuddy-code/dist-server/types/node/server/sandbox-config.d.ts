export type SandboxRulesSyncOutcome = 'applied' | 'skipped';
/** Hot-sync the sandbox a resident session already owns; never activate a cold session. */
export declare function refreshSandboxConfig(sessionId: string, options?: {
    signal?: AbortSignal;
}): Promise<SandboxRulesSyncOutcome>;
