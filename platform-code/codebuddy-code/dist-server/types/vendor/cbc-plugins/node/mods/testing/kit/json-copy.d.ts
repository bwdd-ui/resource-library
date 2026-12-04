/**
 * kit 交给宿主前的 JSON 副本：`undefined` 键省掉、函数丢掉、`Date` 成字符串，与 JSON 往返一致。
 *
 * 参照实现跑在 Bun（JSC）上，`JSON.stringify` 遇到 BigInt 与环抛的 TypeError 文本是 JSC 的。V8 在这两处的
 * TypeError 换成 JSC 的文本再抛；别的错误（`toJSON` / getter 自己抛的）原样抛出。测试自己调 `JSON.stringify`
 * 抛的这两种由 `errorTextOf` 在失败文本里换成同样的文本（`./errors.ts`）。
 */
/** V8 的 message → JSC 的 message；不是这两种时为 `undefined`。 */
export declare function jscTextOf(message: string): string | undefined;
/** `JSON.parse(JSON.stringify(value))`；BigInt 与环按 JSC 的 TypeError 文本抛。 */
export declare function jsonCopy<T>(value: T): T;
//# sourceMappingURL=json-copy.d.ts.map