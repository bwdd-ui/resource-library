/** 抛出值的宿主快照上读不出的成员（见 `createRealmBoundary` 的交出规则）。 */
export declare const unreadable: () => never;
export type AnyFunction = (...args: unknown[]) => unknown;
/** 克隆路径的错误标签；普通事件数据用 false，不拒绝函数而是丢弃函数成员。 */
export type ClonePath = false | 'tool.call arguments' | 'result';
/**
 * 复制时容器嵌套的上限（同 CC：根算第一层，超过 28000 层的值交不出去）。只用在 CC 会克隆的几处交出：
 * `tool.call` 的实参、`next()` 的实参、hook 的答案。
 */
export declare const NESTING_LIMIT = 28000;
/** 超过 {@link NESTING_LIMIT} 时拒绝句子里的说明（同 CC）。 */
export declare const NESTING_DETAIL = "nesting deeper than 28000 levels is not supported";
/** realm 里造边界用的值的帮手（{@link BOUNDARY_SOURCE}）。 */
/** realm 读完的 matcher 节点：null 原型的只读数据，字段都是自有数据成员。 */
export type MatcherNode = {
    readonly kind: 'value';
    readonly value: unknown;
} | {
    readonly kind: 'function';
} | {
    readonly kind: 'regexp';
    readonly source: string;
    readonly flags: string;
} | {
    readonly kind: 'array';
    readonly items: readonly MatcherNode[];
} | {
    readonly kind: 'opaque';
    readonly tag: string;
} | {
    readonly kind: 'record';
    readonly names: readonly string[];
    readonly values: readonly MatcherNode[];
};
export interface BoundarySupport {
    readonly objectPrototype: object;
    record(bare: boolean): Record<PropertyKey, unknown>;
    array(): unknown[];
    error(name: string, message: string): Error;
    date(time: number): Date;
    regexp(source: string, flags: string): RegExp;
    /** 空的 realm `Map` / `Set`；条目由 `mapEntry` / `setEntry` 一条条放进去（复制时逐层填，不递归）。 */
    map(): Map<unknown, unknown>;
    set(): Set<unknown>;
    /** 用 realm 取好的 `Map.prototype.set` 放一条。 */
    mapEntry(map: object, key: unknown, value: unknown): void;
    /** 用 realm 取好的 `Set.prototype.add` 放一条。 */
    setEntry(set: object, value: unknown): void;
    buffer(length: number): ArrayBuffer;
    view(kind: string, buffer: ArrayBuffer, offset: number, length: number): ArrayBufferView;
    /** 一个 realm Promise 与兑现 / 拒绝它的函数；`quiet` 时它的拒绝不算未处理（数据里带着的 Promise）。 */
    deferred(quiet: boolean): {
        readonly promise: Promise<unknown>;
        resolve(value: unknown): void;
        reject(error: unknown): void;
    };
    /** 在 realm 里等 `value` 落定（realm 自己的 `Promise.resolve` 与 `then`），再把结果交给宿主的回调。 */
    settle(value: unknown, onFulfilled: (value: unknown) => void, onRejected: (error: unknown) => void): void;
    /** withhold 掉的 noun 在 realm 里的样子：读任何成员都抛 `refuse()` 给的 realm Error。 */
    withheld(refuse: () => unknown): object;
    /** 在 realm 里调 `fn`：实参数组是 realm 造的（`fn` 是 Proxy 时，trap 拿到的也是 realm 的数组）。 */
    invoke(fn: unknown, self: unknown, ...args: unknown[]): unknown;
    /** 在 realm 里读 `target[key]`：getter 与 Proxy 的 trap 都由 realm 的 `Reflect.get` 调起。 */
    read(target: unknown, key: PropertyKey): unknown;
    /** realm 的 `Object.keys(target)`。 */
    keys(target: unknown): string[];
    /** realm 的 `String(value)`。 */
    text(value: unknown): string;
    /**
     * 一个类实例、Error 或 Proxy 交出时的样子：它自有的可枚举字符串键（realm 的
     * `Object.keys`，原型链上的不算）与值在 realm 里读出，放进一个新的 realm 普通对象；数组（含数组的 Proxy）按下标放进新数组。
     * `lenient` 时读不出的成员（getter、trap 抛出）不放进去（数组的这一格放 undefined），列不出键（`ownKeys` trap 抛出）就是没有成员；
     * 判断是不是数组时抛出（已撤销的 Proxy）照样抛出。
     */
    flatten(value: object, lenient: boolean, indexed?: 'typed' | 'string'): object;
    /** realm 的 `JSON.stringify(value)`；转换与用户回调都留在 realm 里，宿主只拿字符串。 */
    json(value: unknown): string | undefined;
    /** 给一个 realm Promise 挂上什么都不做的拒绝处理函数（它的拒绝不再算未处理）。 */
    quiet(promise: object): void;
    /**
     * 在 realm 里读完一个 matcher：读取、getter、Proxy 的 trap、`length` 的转换都发生在 realm 里，
     * 答案是 {@link MatcherNode} 组成的纯数据，宿主读它碰不到 plugin 代码。超过上限时抛 realm Error。
     */
    matcher(value: unknown, depthLimit: number, valueLimit: number, tooDeep: string, tooMany: string): MatcherNode;
    /** `fn` 是不是 async generator 函数：按 realm 的 `Object.prototype.toString` 读它的标签，读时抛错算不是。 */
    isAsyncGenerator(fn: unknown): boolean;
}
/**
 * 边界在 realm 里用到的内建，取在任何 plugin 代码之前（plugin 改写 `Promise.prototype.then`、`Reflect.apply` 等全局也换不掉）。
 * 宿主交进来的函数都已是 realm 函数（`Realm.callable` 造的，宿主函数被它闭包着）；这些帮手造出的值都是 realm 的。
 */
export declare const BOUNDARY_SOURCE: string;
/** 一个 realm 副本从哪个宿主值来，交回宿主时怎么还原。 */
export type CopyOrigin = 
/** 函数壳、signal、Promise、`$` 等句柄：交回时总是换回原值。`instance` 标记宿主给的类实例，它是数据，不是能力。 */
{
    readonly kind: 'handle';
    readonly original: object;
    readonly instance?: true;
}
/** 宿主错误的副本：`name` / `message` 都没改（且 message 不空）时换回原来的宿主错误，否则交出副本本身。 */
 | {
    readonly kind: 'error';
    readonly original: object;
    readonly name: string;
    readonly message: string;
}
/** 数据副本：自有成员（及其中的数据副本）都没改时换回原值，否则按当前内容另复制一份。 */
 | {
    readonly kind: 'data';
    readonly original: object;
    readonly proto: object | null;
    readonly keys: readonly PropertyKey[];
    readonly values: readonly unknown[];
    readonly length?: number;
};
/** `next` 自有成员的顺序（同 CC）；其余成员（`.catch` 的 `error` / `called`）排在后面。 */
export declare const NEXT_MEMBERS: string[];
export declare const jsonArgumentOf: (noun: PropertyKey | undefined, method: PropertyKey) => number | undefined;
/** 能直接在 realm 里按同名构造器重建的视图。 */
export declare const VIEW_KINDS: Set<string>;
export declare const isObjectLike: (value: unknown) => value is object;
/** `read()`，抛错时为 `undefined`。 */
export declare function guarded<T>(read: () => T): T | undefined;
/** 按错误的内部标记认，跨 realm 也成立；不调值的 Symbol.toStringTag 或 Proxy 的 trap。 */
export declare const isErrorValue: (value: object) => boolean;
/** 自有、可枚举的成员名（字符串在前、symbol 在后，同 `Reflect.ownKeys`）。 */
export declare function enumerableKeys(value: object): PropertyKey[];
/** 读一个成员：数据成员取值，访问器经 getter 读。 */
export declare function memberOf(value: object, key: PropertyKey): unknown;
export declare const defineData: (target: object, key: PropertyKey, value: unknown) => void;
/** hooks realm（或测试文件 realm）与引擎之间的边界（见 {@link createRealmBoundary}）。 */
export interface RealmBoundary {
    /** 宿主的 `register(on, options)` 包装：realm 拿到边界造的 `on` 与冻结的 `options` 副本，抛出 / 拒绝按交出规则还原。 */
    register(register: AnyFunction): AnyFunction;
    /**
     * 在 realm 里等一个 realm 值落定；拒绝时交给 `onRejected`（拿到的是交出规则还原后的值，同 {@link RealmBoundary.thrown}），
     * 兑现时交给 `onFulfilled`（原始值原样，对象与函数换成 `undefined`）。回调在 realm 里那次反应中同步调用，不另加回合。
     */
    settle(value: unknown, onRejected: (error: unknown) => void, onFulfilled?: (value: unknown) => void): void;
    /** 在 realm 里等 `value` 落定；拒绝值是 realm 的原值，只交给 {@link RealmBoundary.loadFailure} 这样在 realm 里读它的地方。 */
    settled(value: unknown): Promise<void>;
    /** 在 realm 的异步作用域里、经 realm 的 `Reflect.apply` 调 `fn`（实参是已在 realm 里的值）；抛出的是 realm 的原值。 */
    invoke(fn: unknown, self: unknown, args: readonly unknown[]): unknown;
    /** 在 realm 里读 `target[key]`；抛出的是 realm 的原值。 */
    read(target: unknown, key: PropertyKey): unknown;
    /** realm 的 `Object.keys(target)`，宿主数组。 */
    keys(target: unknown): string[];
    /** realm 的 `String(value)`；抛出的是 realm 的原值。 */
    text(value: unknown): string;
    /** 抛出 / 拒绝的值交给宿主时的样子（见 {@link createRealmBoundary} 的交出规则）。 */
    thrown(error: unknown): unknown;
    /**
     * 模块求值时抛出 / 拒绝的值交给加载器时的样子：原始值原样；其余换成 message 为它在 realm 里的 `String(value)` 的
     * 宿主 Error（加载器读 message 或 `String`，得到的文本与直接读 realm 的值相同，如 `ReferenceError: x is not defined`）；
     * 在 realm 里也转不成字符串的值（null 原型的对象）换成一个同样转不成字符串的宿主对象。
     */
    loadFailure(error: unknown): unknown;
}
//# sourceMappingURL=realm-boundary-support.d.ts.map