import type { RegisteredMod } from './types';
/**
 * Mod 能力等级 —— 与 `Tier`（hook 链的嵌套顺序）正交，只回答一件事：
 * 这个 mod 被宿主信任到什么程度，能调用多少 `$` API、能挂哪些 hook。
 *
 * 等级是通用语义，不绑定任何来源概念（谁是“一方/三方”由宿主自己的 resolver 决定）。
 * 由高到低：
 *
 * | 等级 | `$` API | hook |
 * |------|---------|------|
 * | `full` | 全部（含未来新增的） | 任意 pattern |
 * | `standard` | 读 / 本地状态 / UI / 写文件与环境 / 会话变更 / 模型 / 工具注册；不含跨出宿主边界的 `process.*`、`http.*`、`mcp.connect`、`session.authorize` | 任意，但不能用 `*` / 取反做全局监听，也不能挂 `plugin.register`（准入权） |
 * | `limited` | 只读 + 本地状态 + UI | 仅生命周期观察事件 |
 * | `minimal` | 会话身份 + 本 mod 的 store/state + 时钟 + `ui.log` | 仅 `session.start` / `session.end` / `turn.complete` / `telemetry.*` |
 *
 * | `custom` | 完全由宿主给的黑白名单规则（`ModAccessRules`）决定；不在上面的包含关系里 | 同左 |
 *
 * 未登记的 API 只对 `full` 开放（默认拒绝）。`custom` 没有规则时按 `minimal` 处理。
 */
export declare const ORDERED_MOD_LEVELS: readonly ['full', 'standard', 'limited', 'minimal'];
/** 可比较权限高低的预设等级；`custom` 的规则由宿主定义，无法与它们排序。 */
export type OrderedModLevel = (typeof ORDERED_MOD_LEVELS)[number];
export declare const MOD_LEVELS: readonly ["full", "standard", "limited", "minimal", "custom"];
export type ModLevel = (typeof MOD_LEVELS)[number];
/** 存量插件与未声明等级的插件的缺省等级：保持历史行为。 */
export declare const DEFAULT_MOD_LEVEL: ModLevel;
/** resolver 抛错 / 返回非法值时的等级：宁可降权，也不放权。 */
export declare const FALLBACK_MOD_LEVEL: ModLevel;
export declare function isModLevel(value: unknown): value is ModLevel;
/** 数字越大权限越高。 */
export declare function modLevelRank(level: OrderedModLevel): number;
/** 取两者中权限较低的一个。 */
export declare function lowerModLevel(a: OrderedModLevel, b: OrderedModLevel): OrderedModLevel;
/**
 * 一份黑白名单。条目是具名事件、`ns.*`（命名空间前缀）或 `*`（全部）。
 * - `allow` 省略：不设白名单，除 `deny` 外都放行（黑名单模式）；
 * - `allow` 给出：只放行命中白名单的；
 * - `deny` 永远优先于 `allow`。
 */
export interface ModAccessList {
    readonly allow?: readonly string[];
    readonly deny?: readonly string[];
}
/** `custom` 等级的规则。省略的一侧（`calls` / `hooks`）不设限。 */
export interface ModAccessRules {
    /** 约束 `$` API 调用（事件名）。 */
    readonly calls?: ModAccessList;
    /** 约束 `on(pattern, ...)` 的 pattern。 */
    readonly hooks?: ModAccessList;
}
/** 校验并深拷贝规则；之后宿主再改原对象不会影响已提交的规则。非法即抛 `TypeError`。 */
export declare function normalizeModAccessRules(rules: unknown): ModAccessRules;
/** 某等级能否发起 `$` 调用 `event`。 */
export declare function isCallAllowedForLevel(level: ModLevel, event: string, rules?: ModAccessRules): boolean;
/** 某等级能否挂 `on(pattern, ...)`。pattern 可能是具名事件、`ns.*`、`*` 或取反。 */
export declare function isHookAllowedForLevel(level: ModLevel, pattern: string, rules?: ModAccessRules): boolean;
/**
 * 包装一个 mod 的 `register`：越权的 `on(...)` 被跳过（并上报一次），其余照常。
 * 被跳过的 `on` 返回一个空的 Registration，因此 `.catch(...)` 之类的链式调用不会炸。
 * `full` 原样返回。
 */
export declare function restrictModForLevel<T extends RegisteredMod>(mod: T, level: ModLevel, report: (message: string) => void, rules?: ModAccessRules): T;
/** 解析一个 mod 等级时宿主能给 resolver 的上下文。 */
export interface ModLevelSubject {
    readonly name: string;
    /** 插件包根目录（plugin.json 所在目录的上一级 / `--plugin-dir` / capabilitiesRoots 路径）。 */
    readonly root?: string;
    /** 插件来源标签（snapshot 里的 `source`）。 */
    readonly source?: string;
    /** 插件所属 marketplace（会话临时根没有）。 */
    readonly marketplace?: string;
    readonly sessionId?: string;
    readonly cwd?: string;
}
/** 返回 `undefined` 表示“没有意见”，落到控制器默认等级。 */
export type ModLevelResolver = (subject: ModLevelSubject) => ModLevel | undefined | null;
export interface ModLevelControllerOptions {
    /** 默认 `full`（存量插件保持原行为）。 */
    readonly default?: ModLevel;
    readonly resolve?: ModLevelResolver;
    /** 按 mod 名预置的等级。 */
    readonly levels?: Readonly<Record<string, ModLevel>>;
    /** `custom` 等级下，按 mod 名预置的黑白名单规则。 */
    readonly rules?: Readonly<Record<string, ModAccessRules>>;
    /** `custom` 等级下，没有专属规则的 mod 使用的规则。 */
    readonly defaultRules?: ModAccessRules;
    /** resolver 抛错时的上报出口；等级降到 `minimal`。 */
    readonly report?: (message: string) => void;
}
/**
 * 宿主侧的等级控制面。优先级：`set(name)` 覆盖 > `resolve` > `default`。
 *
 * - `$` 调用的等级判定是**实时**的：`set` 之后的下一次调用就按新等级放行/拒绝；
 * - hook 的挂载限制在 mod 装载时判定：`set` 之后，要在该 mod 下一次装载（会话激活 / reload）才改变。
 */
export interface ModLevelController {
    /** 控制器默认等级。 */
    getDefault(): ModLevel;
    setDefault(level: ModLevel): void;
    /** 显式覆盖某个 mod 的等级；传 `undefined` 清除覆盖。 */
    set(name: string, level: ModLevel | undefined): void;
    /** 仅返回显式覆盖（不含 resolver / default）。 */
    override(name: string): ModLevel | undefined;
    /** 按 覆盖 > resolver > default 解析。永不抛错。 */
    resolve(subject: ModLevelSubject): ModLevel;
    /** `custom` 等级的规则：该 mod 的专属规则，其次默认规则；都没有则 `undefined`（按 minimal 处理）。 */
    rules(name: string): ModAccessRules | undefined;
    /** 设置某个 mod 的专属规则；传 `undefined` 清除。校验失败抛 `TypeError`，不改动状态。 */
    setRules(name: string, rules: ModAccessRules | undefined): void;
    getDefaultRules(): ModAccessRules | undefined;
    setDefaultRules(rules: ModAccessRules | undefined): void;
    /**
     * 原子批量变更：先整体校验，任何一项非法则抛 `TypeError` 且**不改动任何状态**；
     * 通过后同步一次性提交，期间不会被 `$` 调用观察到中间态。
     */
    update(patch: ModLevelPatch): void;
    /** 原子整体替换覆盖表（不动 default）。同样先校验后提交。 */
    replace(levels: Readonly<Record<string, ModLevel>>): void;
    /** 当前 default 与全部显式覆盖的拷贝。 */
    snapshot(): ModLevelSnapshot;
}
export interface ModLevelPatch {
    readonly default?: ModLevel;
    /** 新增或更新的覆盖。 */
    readonly set?: Readonly<Record<string, ModLevel>>;
    /** 移除的覆盖；与 `set` 同名时以 `set` 为准。 */
    readonly remove?: readonly string[];
    /** 新增或更新的专属规则；同样参与整体校验。 */
    readonly rules?: Readonly<Record<string, ModAccessRules>>;
    /** 移除的专属规则；与 `rules` 同名时以 `rules` 为准。 */
    readonly removeRules?: readonly string[];
    /** 默认规则；`null` 清除。 */
    readonly defaultRules?: ModAccessRules | null;
}
export interface ModLevelSnapshot {
    readonly default: ModLevel;
    readonly overrides: Readonly<Record<string, ModLevel>>;
    readonly rules: Readonly<Record<string, ModAccessRules>>;
    readonly defaultRules?: ModAccessRules;
}
export declare function createModLevelController(options?: ModLevelControllerOptions): ModLevelController;
//# sourceMappingURL=levels.d.ts.map