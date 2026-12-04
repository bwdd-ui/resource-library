/**
 * PreToolUse / PermissionRequest 的「守卫」检查（与 claude 2.1.316 相同），
 * 以及 hooks 设置对象的形状。`./manifest-schema.ts` 与 `./plugin-test-folder.ts`（hooks.json）共用。
 *
 * 守卫的意思：一条装不上的 PreToolUse / PermissionRequest hook 可能正是它旁边那些权限的看门人，
 * 所以它所在的整份声明都不生效；其它事件上的坏条目只记一条 note 并被删掉。
 * 简化：hook 条目只查到 `type`（对象、字符串、已知类型）为止，不再按各类型的完整 schema 校验。
 */
import { type Schema } from './manifest-checks';
/** 守卫问题文本的后缀（`./manifest-schema.ts` 的 `UNLOADABLE_GUARD_SUFFIX` 与此同文）。 */
export declare const GUARD_SUFFIX = "a PreToolUse/PermissionRequest hook that cannot be loaded may be what guards the permissions declared beside it, so nothing it sits in is applied until the entry is fixed or removed";
/** hook 事件名，顺序即 CC。 */
export declare const HOOK_EVENTS: readonly string[];
export declare const GUARDED_EVENTS: ReadonlySet<string>;
/** 报错里收到的值怎么称呼：`an array` / `an object` / `a string` / `null` …… */
export declare function describeReceived(value: unknown): string;
/** 键名里的控制 / 不可见字符写成可见形式（换行 ␤、制表 ␉）。 */
export declare function displayKey(key: string): string;
/** 长得像一个 matcher（`{ matcher?, hooks: [...] }`）。 */
export declare function looksLikeMatcher(value: unknown): boolean;
/** `hooks` 之外（且不在 `unscanned` 里）的地方声明了守卫事件。 */
export declare function guardedHooksOutside(doc: unknown, unscanned: ReadonlySet<string>): boolean;
export declare function holdsGuardedAnywhere(value: unknown): boolean;
export interface HookGuardReport {
    /** 只进 debug 日志的说明（该条目已从对象里删掉）。 */
    readonly notes: string[];
    /** 守卫问题（文本以 `hooks` 开头，调用方把它换成实际路径）。 */
    readonly unloadableGuards: string[];
}
/** 会**就地**删掉非守卫事件上的坏条目。 */
export declare function hookSettingsGuards(hooks: unknown): HookGuardReport;
/** 事件名 → matcher 数组（partial record，未知事件汇成 `Unrecognized keys`）。 */
export declare const hookSettings: Schema;
//# sourceMappingURL=manifest-hook-guards.d.ts.map