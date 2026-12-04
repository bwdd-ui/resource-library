import { INLINE_MARKETPLACE, type ModPlacementResult } from './placement';
/**
 * 托管设置（managed settings）里与 mod 相关的键 —— 对齐官方 `managed-settings.json`。
 * 纯数据与纯函数：文件读取、凭据判断、会话装载都在宿主一侧。
 */
/** 内置守卫在 `prependPlugins` / `appendPlugins` 里的 id。 */
export declare const SEC_DEFAULT_ID = "sec-default@builtin";
/** `/plugin` 与调试日志里守卫的名字；`pluginConfigs` 用它做键。 */
export declare const SEC_DEFAULT_DISPLAY_ID = "cc-plugin-sec-default@builtin";
/** 守卫的运行时身份。用户插件不能占用。 */
export declare const SEC_DEFAULT_NAME = "sec-default";
export interface ManagedModSettings {
    readonly prependPlugins?: readonly string[];
    readonly appendPlugins?: readonly string[];
    readonly enabledPlugins?: Readonly<Record<string, boolean>>;
    /** 市场名 → 来源。只有 `{ source: 'directory', path: <绝对路径> }` 能让其中的插件算作组织的。 */
    readonly extraKnownMarketplaces?: Readonly<Record<string, {
        readonly source?: {
            readonly source?: string;
            readonly path?: string;
        };
    }>>;
    readonly pluginConfigs?: Readonly<Record<string, {
        readonly options?: Readonly<Record<string, unknown>>;
    }>>;
    readonly allowManagedHooksOnly?: boolean;
    readonly disableAllHooks?: boolean;
    readonly disableSideloadFlags?: boolean;
}
/**
 * 官方的合并规则：单值后者替换前者；列表合并并去重；嵌套块逐键合并。
 * 用于 `managed-settings.json` 之后按字母序叠加 `managed-settings.d/*.json`。
 */
export declare function mergeManagedDocuments(documents: readonly Record<string, unknown>[]): Record<string, unknown>;
/** 宽松解析：不认识或形状不对的条目丢弃，其余照常生效（官方：托管设置里的无效条目被删除）。 */
export declare function parseManagedModSettings(raw: unknown): ManagedModSettings;
/** 守卫上的选项。只从托管设置读取；用户、项目、`--settings` 里的同名条目不起作用。 */
export declare function guardOptionsOf(settings: ManagedModSettings): {
    readonly allowManagedModsOnly: boolean;
};
export interface ManagedPluginSubject {
    readonly name: string;
    readonly marketplaceName: string;
    readonly installedPath?: string;
}
/**
 * 这个插件算不算组织的 mod。官方要求同时满足：
 * 1. 托管的 `enabledPlugins` 把它设为 `true`；
 * 2. 托管设置用绝对路径把它的市场指定为本机目录（`extraKnownMarketplaces`）；
 * 3. 它从该目录就地加载。复制进缓存的插件（GitHub、git、URL、npm 来源）算用户的。
 * 会话临时根（`--plugin-dir` / `capabilitiesRoots`）永远是用户的。
 */
export declare function isOrganizationPlugin(settings: ManagedModSettings, plugin: ManagedPluginSubject): boolean;
export type ListSource = 'host' | 'managed' | 'user';
/** 某一会话生效的 mod 排序策略。 */
export interface ModOrderPlan {
    readonly prepend?: {
        readonly ids: readonly string[];
        readonly source: ListSource;
    };
    readonly append?: {
        readonly ids: readonly string[];
        readonly source: ListSource;
    };
    /** 有托管设置（文件、MDM 或宿主嵌入）。组织的 mod 因此存在。 */
    readonly managed?: ManagedModSettings;
}
/**
 * 决定一个插件的 tier 与同层次序（官方 `the order mods run in`）：
 * 1. `prependPlugins` 里的，按列出顺序。托管来源的列表会跳过不算组织的 id；
 * 2. 其余算组织的、且不在 `appendPlugins` 里的 mod；
 * 3. 用户的 mod；
 * 4. `appendPlugins` 里的，按列出顺序。
 * 用户设置里的列表只给用户自己的 mod 排序。
 */
export declare function placeInPlan(plan: ModOrderPlan, plugin: ManagedPluginSubject): ModPlacementResult;
/** 内置守卫的位置。`undefined` 表示这个会话不加载它。 */
export declare function guardRank(plan: ModOrderPlan, guardLoads: boolean): number | undefined;
/**
 * 依赖者先于被依赖者（官方：mod 在它清单 `dependencies` 下列出的 mod 之前运行），其余保持原次序。
 * 出现环时打破环，不丢任何一项。
 */
export declare function dependentsFirst<T>(items: readonly T[], nameOf: (item: T) => string, dependenciesOf: (item: T) => readonly string[]): T[];
export { INLINE_MARKETPLACE };
//# sourceMappingURL=managed.d.ts.map