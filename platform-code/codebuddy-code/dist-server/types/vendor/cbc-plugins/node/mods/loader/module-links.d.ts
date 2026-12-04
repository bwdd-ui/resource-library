/** Babel AST 的一个节点（只读形状）。 */
interface AstNode {
    readonly type: string;
    readonly [key: string]: unknown;
}
/** 一条值导入声明。 */
export interface LinkImport {
    readonly spec: string;
    /** 导入名（默认导入记 `default`），源码顺序；命名空间导入没有名字。 */
    readonly names: readonly string[];
    /** 与 `names` 一一对应的本地名。 */
    readonly locals: readonly string[];
}
/** 一条间接导出：本模块的 `exported` 是 `spec` 指向的模块里的 `imported`。 */
export interface LinkReexport {
    readonly spec: string;
    /** 在目标模块里找的名字；`*` 是目标模块的命名空间（`export * as ns from`、`import * as ns …; export { ns }`）。 */
    readonly imported: string;
    readonly exported: string;
}
/** 一个模块的链接事实；可以 JSON 序列化（编译器把它与转译结果一起缓存）。 */
export interface ModuleLinkFacts {
    /** 模块请求（`import`、`export … from`、`export * from`），源码顺序、去重：链接时按这个顺序先链接依赖。 */
    readonly requests: readonly string[];
    readonly imports: readonly LinkImport[];
    /**
     * 间接导出，按 CC 核对的顺序：先是 `export { a as b } from`（源码顺序），后是把导入的绑定再导出的那些
     * （`import { T } from './x'; export { T }`，按导入的顺序；同一个导入按导出的顺序）。
     */
    readonly reexports: readonly LinkReexport[];
    /** 本地导出：`[导出名, 本地绑定名]`；`export default <表达式>` 的本地名是 `*default*`。 */
    readonly locals: ReadonlyArray<readonly [string, string]>;
    /** `export * from` 的来源。 */
    readonly starSources: readonly string[];
}
/** `claude-code` 运行时（state 库，`./mod-runtime.ts`）的导出名，与 CC 的那份相同。 */
export declare const MOD_RUNTIME_EXPORT_NAMES: readonly string[];
/** 运行时模块（`claude-code` 与别名 `codebuddy-code`）→ 导出名，给 `checkModuleLinks` 的外部模块用。 */
export declare const MOD_RUNTIME_LINK_EXPORTS: Readonly<Record<string, readonly string[]>>;
/** 一条 import 声明在转译后是否还在（`import type`、说明符全带 `type` 的不在；`import {} from` 在）。 */
export declare function importRequestsModule(node: AstNode): boolean;
/** 一个模块的链接事实：只看 Program 的顶层语句（`var` 还看顶层语句里的块），不执行。 */
export declare function linkFactsOf(program: {
    readonly body: readonly AstNode[];
} | AstNode): ModuleLinkFacts;
/** `checkModuleLinks` 看到的图。 */
export interface LinkGraph {
    /** 一个模块的事实；undefined 表示认不清（JSON、读不到的、外部模块），不查它的导入，也不查对它的导入。 */
    factsOf(module: string): ModuleLinkFacts | undefined;
    /** `module` 里的 `spec` 指向哪个模块（文件路径，或外部模块名本身）；undefined 表示不查。 */
    targetOf(module: string, spec: string): string | undefined;
    /** 外部模块（`claude-code` 等）的导出名；不是外部模块时为 undefined。 */
    externalExports(module: string): readonly string[] | undefined;
}
/**
 * 按 ES 的链接顺序核对整张图：依赖先于导入方（按模块请求的源码顺序深度优先），一个模块里先间接导出、后导入。
 * 第一处不符时抛 `SyntaxError`，文本与 CC（Bun/JSC）实测的相同：
 * - 导入名：`Export named '${name}' not found in module '${target}'.`（target 是绝对路径，外部模块是模块名）；
 *   有歧义时 `Export named '${name}' cannot be resolved due to ambiguous multiple bindings in module '${target}'.`；
 * - 默认导入：本地名正好是目标的一个导出时 `module '${target}' does not have an export named 'default'. Did you mean '${local}'?`，
 *   否则 `Missing 'default' export in module '${target}'.`；
 * - 间接导出（报的是本模块导出的名字，spec 照源码写法）：有歧义时 `Cannot export '${exported}' multiple times in '${spec}'`；
 *   找不到时，导入名或导出名是 `default` 则 `export default cannot be used with export *`，否则
 *   `export '${exported}' not found in '${spec}'`。
 */
export declare function checkModuleLinks(graph: LinkGraph, entry: string): void;
export {};
//# sourceMappingURL=module-links.d.ts.map