import type { MatcherNode } from './realm-boundary-support';
/**
 * realm 读完的 matcher 换成宿主的值。它是规则不是数据：RegExp 换成同样规则的宿主 RegExp，函数和其他类型的对象留下替身，
 * 由注册时的检查说明为什么不收，不能在这里丢掉，丢掉一项就等于这个字段不再限制命中。
 */
export declare const hostMatcherOf: (node: MatcherNode) => unknown;
//# sourceMappingURL=realm-matcher.d.ts.map