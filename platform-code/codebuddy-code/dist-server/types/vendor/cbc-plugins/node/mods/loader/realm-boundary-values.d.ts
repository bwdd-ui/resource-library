import { type BoundarySupport, type ClonePath, type CopyOrigin } from './realm-boundary-support';
/** 错误副本的名称与非空说明未变时，才可交回宿主原件。 */
export declare const errorUnchanged: (copy: object, origin: {
    readonly name: string;
    readonly message: string;
}, read: (target: unknown, key: PropertyKey) => unknown) => boolean;
/** 交出时一个还没填完的宿主容器（见 `toHost`）；`alias`：它是这个值展平出来的。 */
export interface OutFrame {
    readonly source: object;
    readonly out: Record<PropertyKey, unknown>;
    readonly keys: readonly PropertyKey[];
    index: number;
    readonly isArray: boolean;
    readonly alias?: object;
    /** Map / Set 条目也要检查，但不写入展平后的对象；键和值不额外增加一层。 */
    readonly entries?: readonly unknown[];
    entryIndex: number;
    /** 条目下的数据只检查、计层，不还原句柄或构造可交付的异步值。 */
    readonly checkOnly: boolean;
    /** Error 的成员只做可读性与层数检查，克隆交付时仍丢弃。 */
    readonly clone: ClonePath;
    readonly discardMembers: boolean;
}
/** 一次交出的规则：`clone` 见 {@link ClonePath}；`keepFunctions` 时函数成员换成宿主包装；`nesting` 给出嵌套超过上限时抛的值（不给时不设上限）。 */
export interface OutRules {
    readonly clone: ClonePath;
    readonly keepFunctions: boolean;
    readonly nesting?: () => unknown;
    /** 答案里读不出或分不清类型的成员略过；next 的直接成员仍保留分类失败。 */
    readonly omitUnreadable?: boolean;
}
/** 交出遍历需要的边界操作；用户代码的读取与转换仍由它所属的 realm 完成。 */
interface OutBoundary {
    readonly support: BoundarySupport;
    readonly hostCopies: WeakMap<object, object>;
    restored(value: object): {
        readonly value: unknown;
    } | undefined;
    hostResult(value: object): {
        readonly value: unknown;
    } | undefined;
    cloneRefusal(clone: Exclude<ClonePath, false>): unknown;
    memberOf(value: object, key: PropertyKey): unknown;
    flatten(value: object, indexed?: 'typed' | 'string', lenient?: boolean): object;
    functionOf(value: object): unknown;
    promiseOf(value: object, rules: OutRules): unknown;
    iteratorOf(value: object, clone: ClonePath): unknown;
}
export declare const isPluginCopy: (value: object) => boolean;
/** 逐层复制交出的数据；Map / Set 的条目使用同一层数预算，但它们的值不会交付或转换成宿主句柄。 */
export declare function copyToHost(root: unknown, seen: Map<object, unknown>, rules: OutRules, boundary: OutBoundary): unknown;
/** realm 自己的值：原型链走到 realm 的 `Object.prototype`（有上限；碰到 Proxy 就停，不调它的 trap）。 */
export declare const isRealmValue: (value: object, realmPrototype: object) => boolean;
/**
 * 宿主自己造的对象：原型链走到宿主的 `Object.prototype` / `Function.prototype`（有上限；碰到 Proxy 就停，不调它的 trap）。
 * plugin 代码拿不到宿主的对象，所以它抛不出这样的值；这样的值只能是宿主代码（含宿主栈耗尽时）造的。
 */
export declare const isHostMade: (value: object, realmPrototype: object) => boolean;
/** 字节数据按原生内部槽复制进 realm，不调用 plugin 的方法。 */
export declare const bytesIntoRealm: (value: object, support: BoundarySupport) => unknown;
/** 数据副本（连同其中的数据副本）没改过：逐个查，不递归。 */
export declare const dataUnchanged: (root: object, rootOrigin: Extract<CopyOrigin, {
    kind: 'data';
}>, origins: WeakMap<object, CopyOrigin>) => boolean;
export {};
//# sourceMappingURL=realm-boundary-values.d.ts.map