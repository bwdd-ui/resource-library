export declare const MATCHER_DEPTH_LIMIT = 8;
export declare const MATCHER_VALUE_LIMIT = 256;
/** 字符串 matcher 的长度上限，也是 RegExp matcher 读的长度上限。 */
export declare const MATCHER_TEXT_LIMIT = 65536;
export declare const MATCHER_TOO_DEEP = "the matcher is deeper than 8 levels (a partial of e is a few levels deep; a cycle never ends)";
export declare const MATCHER_TOO_MANY = "the matcher holds more than 256 values (a partial of e names a few fields)";
/** 跨 realm 交来的非普通对象：只留下它的类型标签，够注册时说明它为什么不是 matcher。 */
export declare class OpaqueMatcherValue {
    readonly tag: string;
    constructor(tag: string);
}
/** `on()` 的 matcher 为什么注册不了；能注册时是 `undefined`。 */
export declare const matcherProblem: (matcher: unknown, where: string) => string | undefined;
//# sourceMappingURL=matcher-rules.d.ts.map