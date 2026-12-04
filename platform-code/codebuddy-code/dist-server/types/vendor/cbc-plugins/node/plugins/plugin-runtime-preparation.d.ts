import { type PluginComponents, type PluginInfo, type PluginWorkspaceRuntimePreparation } from './plugin-protocol';
/** Prepare an ordered snapshot; publication and component caches belong to the caller. */
export declare function preparePluginRuntime(plugins: readonly PluginInfo[], loadComponents: (plugin: PluginInfo) => Promise<PluginComponents | undefined>, options?: {
    readonly signal?: AbortSignal;
    readonly pluginIds?: ReadonlySet<string>;
    /** A required host input may reject instead of publishing a partial snapshot. */
    readonly onLoadError?: (plugin: PluginInfo, error: unknown) => void;
}): Promise<PluginWorkspaceRuntimePreparation>;
//# sourceMappingURL=plugin-runtime-preparation.d.ts.map