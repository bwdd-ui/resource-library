/**
 * Bun（JavaScriptCore 的 `JSON.parse`）对一段坏 JSON 的报错文本。
 *
 * CC 在 Bun 上运行，manifest 的 JSON 报错是 JSC 的措辞（`JSON Parse error: Expected '}'` 等）；Node 的 V8 措辞完全不同，
 * 且只给位置、不说缺什么。这里不改写 V8 的文本，而是按 JSC 严格 JSON 解析器的状态机重新走一遍输入文本，
 * 找到 JSC 会停下的位置与原因。各条文本对照 `claude` 2.1.316 的实测。
 * 输入文本其实能解析（与 V8 判断不一致）时返回 undefined，由调用方原样保留 V8 的文本。
 */
/** JSC 会给出的原因（不带 `JSON Parse error: ` 前缀）；输入文本可解析时为 undefined。 */
export declare function jscJsonParseReason(text: string): string | undefined;
//# sourceMappingURL=json-parse-message.d.ts.map