export declare const SESSION_PLUGIN_OPTIONS_META_KEY = "codebuddy.ai/pluginOptions";
type SessionPluginOption = string | number | boolean | readonly string[];
/** Effective non-sensitive options resolved by the host at session creation. */
export type SessionPluginOptions = Readonly<Record<string, Readonly<Record<string, SessionPluginOption>>>>;
export interface SessionPluginOptionsFact {
    readonly type: 'session-meta';
    readonly id: string;
    readonly timestamp: number;
    readonly meta: Readonly<{
        [SESSION_PLUGIN_OPTIONS_META_KEY]: SessionPluginOptions;
    }>;
}
export declare function readSessionPluginOptionsSnapshot(meta: Readonly<Record<string, unknown>> | undefined): SessionPluginOptions | undefined;
/** An off-tree creation fact, kept out of replay and model history. */
export declare function sessionPluginOptionsFact(pluginOptions: SessionPluginOptions): SessionPluginOptionsFact;
export {};
//# sourceMappingURL=session-plugin-options.d.ts.map