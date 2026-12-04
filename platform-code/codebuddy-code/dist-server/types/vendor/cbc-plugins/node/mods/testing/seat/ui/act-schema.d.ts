type Path = readonly string[];
export type Check = (value: unknown, path: Path) => string[];
export declare const text: Check;
export declare const boolean: Check;
export declare const number: Check;
/** `number().nonnegative()`。 */
export declare const nonNegative: Check;
/** `number().int().nonnegative()`。 */
export declare const count: Check;
export declare function oneOf(values: readonly (string | boolean)[]): Check;
/** `literal(true).optional()`：修饰键出现时必须字面为 `true`。 */
export declare const flag: Check;
export declare function optional(check: Check): Check;
/** `string().refine(test, message)`：类型对了才跑 refine。 */
export declare function refined(test: (value: string) => boolean, message: string): Check;
/** `record(string(), json())`：普通对象；值已是 JSON（kit 侧按 JSON 规整过）。 */
export declare const record: Check;
/** `json()`（必填）。 */
export declare const json: Check;
export declare function shape(fields: Readonly<Record<string, Check>>): Check;
/** `union([a, b])`：都不过时 `${path}: ${a 的问题}; or ${b 的问题}`（各自不带路径）。 */
export declare function either(...checks: readonly Check[]): Check;
/** 校验并在失败时抛 CC 的 `${label}: ${issues}`。 */
export declare function parsed<T>(check: Check, value: unknown, label: string): T;
export {};
//# sourceMappingURL=act-schema.d.ts.map