import type { HookConfig } from '../../../../node/hooks/hook-protocol.js';
import { checkPluginUserConfig } from '../mods/loader/manifest-schema';
import { type UserConfigLog } from '../mods/loader/user-config';
import type { PluginOptionSchema, PluginOptionValues } from './plugin-options-storage';
export { MissingPluginUserConfigError } from '../mods/loader/user-config';
/** Parse metadata stays on definitions; structuredClone deliberately omits this private symbol. */
export declare const PLUGIN_COMPONENT_FILE: unique symbol;
export interface PluginEnvironmentContext {
    /** Parse shared definitions without reading or binding any session configuration. */
    deferBinding?: boolean;
    /** A degraded parse must not become a reusable definition snapshot. */
    onLoadError?: () => void;
    environment?: Readonly<NodeJS.ProcessEnv>;
    pluginId: string;
    pluginRoot: string;
    projectDir: string;
    options: PluginOptionValues;
    /** MCP/LSP use filled component values; hooks and content keep stored values over explicit defaults. */
    componentOptions?: PluginOptionValues;
    userConfig: PluginOptionSchema;
}
export interface SubstitutePluginVariablesOptions {
    /** Content is model-visible, so sensitive user_config values must not be exposed. */
    mode?: 'config' | 'content';
    /** Hook commands use POSIX paths on Windows; MCP/LSP configs keep native paths. */
    transformPath?: (value: string) => string;
    /** Expand regular process environment placeholders after plugin variables. */
    expandEnvironment?: boolean;
    component?: boolean;
}
/** Claude Code replaces every character outside this exact allow-list with '-'. */
export declare function sanitizePluginDataId(pluginId: string): string;
export declare function getPluginDataDirectory(pluginId: string, pluginsDirectory?: string): string;
export declare function ensurePluginDataDirectory(pluginId: string, pluginsDirectory?: string): Promise<string>;
export declare function removePluginDataDirectory(pluginId: string, pluginsDirectory?: string): Promise<void>;
export declare function ensurePluginDataDirectoryForText(text: string, context: PluginEnvironmentContext): Promise<void>;
export { checkPluginUserConfig };
/** 直接加载组件时也读取并校验同一份 manifest 配置声明。 */
export declare function readPluginUserConfig(root: string): Promise<PluginOptionSchema>;
export declare function resolvePluginOptionValues(userConfig: PluginOptionSchema | undefined, storedOptions: PluginOptionValues | undefined, log?: UserConfigLog): PluginOptionValues;
export declare function createPluginEnvironmentContext(pluginId: string, pluginRoot: string, options?: PluginOptionValues, userConfig?: PluginOptionSchema, projectDir?: string, environment?: Readonly<NodeJS.ProcessEnv>, log?: UserConfigLog): PluginEnvironmentContext;
export declare function toPluginOptionEnvKey(key: string): string;
export declare function buildPluginOptionEnvironment(options: PluginOptionValues): Record<string, string>;
export declare function buildPluginSubprocessEnvironment(context: PluginEnvironmentContext, transformPath?: (value: string) => string): Promise<Record<string, string>>;
export declare function substitutePluginVariables(text: string, context: PluginEnvironmentContext, options?: SubstitutePluginVariablesOptions): string;
export declare function enrichPluginHookConfigs(hooks: Partial<Record<string, HookConfig[]>>, context: PluginEnvironmentContext, transformPath?: (value: string) => string): Promise<Record<string, HookConfig[]>>;
//# sourceMappingURL=plugin-environment.d.ts.map