/**
 * Env var the host uses to advertise its capabilities to builtin-plugin MCP
 * stdio children (injected by McpServerManager alongside
 * CODEBUDDY_SERVICE_PROXY_URL / CODEBUDDY_PLUGIN_ROOT). Comma-separated,
 * dot-hierarchical capability bits — see HOST_CAPABILITY.
 */
export declare const HOST_CAPABILITIES_ENV = "CODEBUDDY_HOST_CAPABILITIES";
/**
 * Capability bits, dot-hierarchical (aligned with ACP/MCP
 * `capabilities.elicitation.form`). Plugins read the var, split on `,`, and
 * `includes()` the bit they care about; unknown future bits are ignored.
 */
export declare const HOST_CAPABILITY: {
    /** Host can present a generic elicitation form. */
    readonly ELICITATION_FORM: "elicitation.form";
    /** Host renders MCP Apps and handles their standard ui/* requests. */
    readonly MCP_APPS_CARDS: "mcp-apps.cards";
};
/**
 * Process-level snapshot of independently negotiated host capabilities.
 * Populated before the first plugin MCP spawn; forms never imply MCP Apps.
 */
export declare class HostCapabilityProvider {
    private readonly capabilities;
    /** Advertise `elicitation.form` (peer declared it can render an elicitation form). Idempotent. */
    markElicitationForm(): void;
    /** Independent of generic elicitation forms. */
    markMcpAppsCards(): void;
    /** Whether a capability bit has been advertised (exported for tests / internal checks). */
    has(capability: string): boolean;
    /**
     * Comma-separated capability bits for `CODEBUDDY_HOST_CAPABILITIES`, or
     * `undefined` when none have been advertised — callers then OMIT the env
     * var entirely so the plugin reads "not present" and fail-opens.
     */
    toEnvValue(): string | undefined;
}
/** An explicit daemon launch scope must not be widened by default ACP capabilities. */
export declare function resolveMcpHostCapabilities(negotiated: string | undefined, launchScope: string | undefined): string | undefined;
