/**
 * plugin.json 校验用的小型 schema 组合子（`./manifest-schema.ts` 的内部件，不进 barrel）。
 *
 * 只复刻 CC 所用 zod 4 的**可见语义**，不是 zod：
 * - 类型不符 / 枚举不中 / record 键不合 / union 全不中 → **中止型**问题（其后本层的 check 不再跑）；
 * - `min` / `startsWith` / `refine` / strict 的多余键 → **可续型**问题（同层其余 check 照跑）；
 * - union：任一分支无问题即取它；否则恰有一个分支「未中止」时报那个分支的问题，其余报 `Invalid input`；
 * - pipe（`transform`）：左侧有任何问题即整体中止。
 * 文本按 zod 4 的 en 词表与 CC 的自定义文本给出。
 */
export type IssuePath = readonly (string | number)[];
export interface Issue {
    readonly path: IssuePath;
    readonly message: string;
    /** zod 4 的 `continue`：true = 可续，false = 中止。 */
    readonly continue: boolean;
}
export interface Parsed {
    value: unknown;
    issues: Issue[];
    /** pipe 把左侧有问题的结果整体标为中止。 */
    aborted?: boolean;
}
export type Schema = (input: unknown) => Parsed;
/** 一个附加检查：返回问题文本（或带路径 / 中止标记的问题），通过则返回 undefined。 */
export type Check<T> = (value: T) => string | {
    readonly path?: IssuePath;
    readonly message: string;
    readonly abort?: boolean;
} | undefined;
export declare function isAborted(result: Parsed, from?: number): boolean;
export declare function isPlainObject(value: unknown): value is Record<string, unknown>;
/** zod 4 en 词表的 `received` 一词。 */
export declare function receivedOf(input: unknown): string;
export declare const str: (...checks: Check<string>[]) => Schema;
export declare const num: (...checks: Check<number>[]) => Schema;
export declare const bool: () => Schema;
export declare const unknownValue: () => Schema;
export declare function literal(expected: string): Schema;
export declare function enumOf(values: readonly string[]): Schema;
export declare function optional(schema: Schema): Schema;
export declare function withDefault(schema: Schema, fallback: unknown): Schema;
export declare function refined<T>(schema: Schema, ...checks: Check<T>[]): Schema;
/** zod 4 pipe：左侧有问题即中止，否则把值交给 `map`。 */
export declare function transformed(schema: Schema, map: (value: never) => unknown): Schema;
export declare function preprocessed(map: (input: unknown) => unknown, schema: Schema): Schema;
export declare function lazy(make: () => Schema): Schema;
export declare function arrayOf(element: Schema, ...checks: Check<unknown[]>[]): Schema;
export type ObjectMode = 'strip' | 'strict' | 'loose';
export declare function unrecognizedKeysText(keys: readonly string[]): string;
/** zod 4 object：shape 按声明顺序；strict 的多余键是一条可续问题；loose 保留多余键。 */
export declare function objectOf(shape: Readonly<Record<string, Schema>>, mode?: ObjectMode, ...checks: Check<Record<string, unknown>>[]): Schema;
export interface RecordOptions {
    /** 键是枚举且为 partial（zod `partialRecord`）：不在枚举里的键汇成一条 `Unrecognized keys`。 */
    readonly enumKeys?: boolean;
}
export declare function recordOf(keySchema: Schema, valueSchema: Schema, options?: RecordOptions): Schema;
/** zod 4 union（含「恰一个未中止分支」规则）。 */
export declare function unionOf(...options: Schema[]): Schema;
export declare const minLength: (n: number, message?: string) => Check<string>;
export declare const maxLength: (n: number, message?: string) => Check<string>;
export declare const minItems: (n: number, message?: string) => Check<unknown[]>;
export declare const maxItems: (n: number, message?: string) => Check<unknown[]>;
export declare const startsWith: (prefix: string) => Check<string>;
export declare const endsWith: (suffix: string) => Check<string>;
export declare const matches: (pattern: RegExp, message?: string) => Check<string>;
export declare const isUrl: Check<string>;
export declare const intNumber: Check<number>;
export declare const positive: Check<number>;
export declare const nonNegative: Check<number>;
export declare const atMost: (n: number) => Check<number>;
export declare const where: <T>(test: (value: T) => boolean, message: string) => Check<T>;
//# sourceMappingURL=manifest-checks.d.ts.map