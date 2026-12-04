/**
 * providerData.toolResult 与模型 output 之间的去重工具（#168057）。
 *
 * 内置工具/MCP 归一化后，toolResult.content（以及部分 renderer.value）与 output 文本是
 * 同一份正文（见 input-item-processors.normalizeTextOutput）。保存历史时这两份数据各自外置，
 * 会把同一份正文写两遍；这里集中判定「渲染副本是否携带 output 之外的信息」。
 */
/** UI-only tool render data is never allowed to grow with the model-output limit. */
export declare const MAX_INLINE_TOOL_RENDER_BYTES: number;
/** 本次保存中 output 文本被外置后的结果，供渲染副本复用同一个 blob。 */
export interface ExternalizedOutputText {
    originalText: string;
    placeholder: string;
}
/**
 * output 文本中的图片 data URI 被替换为 image_blob_ref 后，同步替换与原文相同的
 * toolResult.content / renderer.value。否则同一张图会以 base64 形式再进入渲染副本落盘。
 * 返回新的 providerData；无需同步时返回 undefined。
 */
export declare function syncDuplicatedToolResultText(providerData: unknown, previousText: string, nextText: string): Record<string, any> | undefined;
/**
 * 渲染副本只需告诉用户完整内容在哪里，不再重复携带 2KiB 模型预览。
 * 保留标准标签与路径行，TUI/Web UI 即使不支持富渲染也能稳定显示。
 */
export declare function compactPersistedOutput(persistedOutput: string): string;
/**
 * 判断渲染副本能否直接指向已外置的 output blob，而不必再写 `<callId>-render.txt`：
 * content 与 output 原文同源，且 renderer 去掉重复的 value 后剩余数据仍可内联。
 * renderer 带独立的大块数据（如 Bash displayText、Write originalContent）时返回 false，
 * 仍走原有的整体外置，保证 #128411 的 JSONL 体积上限不退化。
 */
export declare function canReuseExternalizedOutput(toolResult: Record<string, any>, originalText: string): boolean;
//# sourceMappingURL=tool-render-dedup.d.ts.map