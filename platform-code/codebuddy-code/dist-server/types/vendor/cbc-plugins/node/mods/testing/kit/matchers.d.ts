/** 一次检查的结论。 */
export interface Verdict {
    readonly isPassing: boolean;
    /** `Expected:` 之后的文本（不含 `not `）。 */
    readonly expected: string;
    /** `Received:` 的文本；缺省为 `format(received)`。 */
    readonly shown?: string;
}
/** `value` 普通；`resolved` / `rejected` 来自 `.resolves` / `.rejects`（`rejected` 让 `toThrow` 读拒绝值本身）。 */
export type MatcherMode = 'value' | 'resolved' | 'rejected';
export type MatcherCheck = (received: unknown, args: readonly unknown[], mode: MatcherMode) => Verdict;
export type MatcherName = 'toBe' | 'toEqual' | 'toStrictEqual' | 'toMatchObject' | 'toContain' | 'toContainEqual' | 'toHaveLength' | 'toHaveProperty' | 'toBeUndefined' | 'toBeDefined' | 'toBeNull' | 'toBeTruthy' | 'toBeFalsy' | 'toBeNaN' | 'toBeGreaterThan' | 'toBeGreaterThanOrEqual' | 'toBeLessThan' | 'toBeLessThanOrEqual' | 'toMatch' | 'toStartWith' | 'toEndWith' | 'toBeInstanceOf' | 'toThrow';
/** 全部匹配器名，顺序即 CC 表顺序。 */
export declare const MATCHER_NAMES: readonly MatcherName[];
/** 名字 → 检查函数。 */
export declare function matcherTable(): Readonly<Record<MatcherName, MatcherCheck>>;
//# sourceMappingURL=matchers.d.ts.map