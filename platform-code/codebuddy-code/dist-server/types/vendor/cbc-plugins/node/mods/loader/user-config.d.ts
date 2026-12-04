/** 供测试席位、生产模块和组件配置共用的 userConfig 解析规则。 */
import type { UserConfigField } from './plugin-manifest';
export type UserConfigValue = string | number | boolean | readonly string[];
export type UserConfigValues = Readonly<Record<string, UserConfigValue>>;
export type UserConfigLog = (line: string, level: 'debug' | 'warn' | 'error') => void;
export interface UserConfigCheck {
    readonly valid: boolean;
    readonly errors: readonly string[];
}
/** 设置按别名在前、完整身份在后的顺序合并；内联插件支持裸名称。 */
export declare function userConfigSettingIds(pluginId: string): readonly string[];
export declare function userConfigSourceText(pluginId: string): string;
/** 填充默认值并过滤枚举外的已存值，不做类型转换或校验。未声明的键继续保留。 */
export declare function fillUserConfigDefaults(stored: Readonly<Record<string, unknown>>, schema: Readonly<Record<string, UserConfigField>>, log?: UserConfigLog): Record<string, unknown>;
export declare function validateUserConfigValues(values: Readonly<Record<string, unknown>>, schema: Readonly<Record<string, UserConfigField>>): UserConfigCheck;
/** 每个枚举外的已存值对应一条提示；调用方负责会话内去重。 */
export declare function outOfOptionsNotices(stored: Readonly<Record<string, unknown>>, schema: Readonly<Record<string, UserConfigField>>): readonly string[];
export interface ResolveRegisterOptionsInput {
    readonly pluginName: string;
    readonly pluginId: string;
    readonly schema?: Readonly<Record<string, UserConfigField>>;
    readonly stored: Readonly<Record<string, unknown>>;
    /** Validated non-sensitive values pinned at session creation. */
    readonly snapshot?: UserConfigValues;
    readonly log?: UserConfigLog;
    readonly notice?: (text: string) => void;
}
export declare class UserConfigOptionsError extends Error {
}
/** Resolve the non-sensitive part of a session Mod configuration against its manifest. */
export declare function resolveSessionModOptions(pluginId: string, values: UserConfigValues, schema?: Readonly<Record<string, UserConfigField>>, fillDefaults?: boolean): UserConfigValues;
/** register 的严格入口。无配置项时不读取已存值。 */
export declare function resolveRegisterOptions(input: ResolveRegisterOptionsInput): UserConfigValues;
/** 重载仅比较声明的非敏感字段；密钥与扩展键不参与身份判断。 */
export declare function registerOptionsIdentity(values: Readonly<Record<string, unknown>>, schema?: Readonly<Record<string, UserConfigField>>): string;
/** 保留测试席位的调用接口；解析规则与生产入口共用。 */
export declare function resolveUserConfigValues(schema: Readonly<Record<string, UserConfigField>> | undefined, stored: Readonly<Record<string, unknown>> | undefined, options: {
    readonly pluginName: string;
    readonly sourceSuffix?: string;
    readonly onDebug?: (line: string) => void;
}): UserConfigValues;
export declare function resolvePluginTestOptions(schema: Readonly<Record<string, UserConfigField>> | undefined, testOptions: Readonly<Record<string, unknown>> | undefined, pluginName: string, onDebug?: (line: string) => void, sourceSuffix?: string): UserConfigValues;
export declare function optionsOutsideWarnings(schema: Readonly<Record<string, UserConfigField>> | undefined, stored: Readonly<Record<string, unknown>> | undefined): readonly string[];
export declare function pluginConfigsSourceSuffix(pluginIds: readonly string[]): string;
/** 配置替换不校验类型；内容模式隐藏敏感字段，并保留未设置的占位符。 */
export declare function substituteUserConfigVariables(text: string, input: {
    readonly pluginId: string;
    readonly values: Readonly<Record<string, unknown>>;
    readonly schema?: Readonly<Record<string, UserConfigField>>;
    readonly mode?: 'config' | 'content';
}): string;
export declare class MissingPluginUserConfigError extends Error {
    readonly pluginId: string;
    readonly key: string;
    constructor(pluginId: string, key: string);
}
//# sourceMappingURL=user-config.d.ts.map