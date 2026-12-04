/** drawing 里的一个元素（CC 官方 JSX runtime 的形状；`press` / `part` / `client` 等盖章字段按需出现）。 */
export interface DrawnElement {
    readonly type: string;
    readonly props?: Readonly<Record<string, unknown>>;
    readonly children?: readonly DrawnNode[];
}
/** 元素或一段文字。 */
export type DrawnNode = DrawnElement | string;
/** 一棵已画出的树及其坐标。 */
export interface DrawnTree {
    readonly plugin: string;
    readonly surface: string;
    readonly component: string;
    readonly requestId: string;
    readonly tree: DrawnElement | null;
}
export interface FoundElement {
    readonly type: string;
    readonly key: string | undefined;
    readonly props: Readonly<Record<string, unknown>>;
    readonly text: string;
    readonly children: readonly DrawnNode[];
}
export interface ElementQuery {
    readonly type?: string;
    readonly key?: string;
    readonly text?: string | {
        readonly source: string;
        readonly flags: string;
    };
}
export interface HostedElement {
    readonly drawing: DrawnTree;
    readonly element: DrawnElement;
}
type Handler = (...args: unknown[]) => unknown;
/** 记下一个序列化元素的属主（画它的 plugin）与它摘下的闭包（`onPress` / `onSubmit` …）。 */
export declare function hostElement(element: DrawnElement, plugin: string, own: ReadonlyMap<string, Handler>): void;
/** 元素自己的某个闭包。 */
export declare function handlerOf(element: DrawnElement, name: string): Handler | undefined;
/**
 * 可被 `press` / `input` / `select` 找到的元素：带 `press: { plugin, handle }` 且 `props.key` 是字符串的
 * `Button`、`Input`、`Select`，以及答链接（因而带 `press`）的 `Markdown`。
 */
export declare function isHosted(element: DrawnElement, tag: string): boolean;
/** 元素的属主；没记过时归 `fallback`（树的 plugin）。 */
export declare function ownerOf(element: DrawnElement, fallback: string): string;
/** 元素的地址（CC：`props.key`；Button 的 key 在绘制时已按官方规则从 label 补上）。 */
export declare function keyOf(element: DrawnElement): string | undefined;
/** 前序遍历（外层优先），文字跳过。 */
export declare function eachElement(tree: DrawnNode | null, visit: (element: DrawnElement) => void): void;
/** 引擎层 `$.ui.press/input/select`：找唯一的元素，否则抛 CC 的 none / several 文本。 */
export declare function lookupHosted(act: 'press' | 'input' | 'select', drawings: readonly DrawnTree[], target: {
    readonly plugin: string;
    readonly key: string;
    readonly tag: string;
    readonly requestId?: string;
    readonly surface?: string;
}): HostedElement;
/**
 * 元素显示的文本：字符串 children 递归拼接；元素自身的前缀只有叶子规则——
 * `Button` 没有 children 时它的 `label`，`Link` 的 `label || href`，`Markdown` 的 `text`，`Code` 的 `source`，`Input` 的 `value`。
 */
export declare function shownTextOf(node: DrawnNode): string;
/** 前序、外层优先。 */
export declare function findElements(tree: DrawnElement | null, query: ElementQuery, all: boolean): FoundElement[];
export {};
//# sourceMappingURL=element-lookup.d.ts.map