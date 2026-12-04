import type { Matcher, Pattern } from '../types';
/** 个别事件对 matcher 的额外要求；模式选中这些事件时才查。 */
export declare const eventMatcherProblem: (pattern: Pattern, matcher: Matcher) => string | undefined;
/**
 * 各事件 `next(e)` 不能改的键。matcher 在这些键上不命中的 hook 一开始就不进链：
 * 下层再怎么改写也不会让它命中，所以它不占位置，也不留 trace 行。
 */
export declare const PINNED_MATCH_KEYS: Readonly<Partial<Record<string, readonly string[]>>>;
//# sourceMappingURL=matcher-events.d.ts.map