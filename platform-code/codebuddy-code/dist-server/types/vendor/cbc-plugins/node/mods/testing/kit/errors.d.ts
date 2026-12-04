/** 普通 `Error`，`name` 改成 `AssertionError`。 */
export declare function assertionErrorOf(message: string): Error;
/** 只看 `name`，因此别的 realm 造的同名错误也算。 */
export declare function isAssertionError(error: unknown): boolean;
/** 失败文本：非空字符串 `stack`，否则字符串 `message`，否则 `String(error)`；连它也抛时说这个值打印不出来。 */
export declare function errorTextOf(error: unknown): string;
//# sourceMappingURL=errors.d.ts.map