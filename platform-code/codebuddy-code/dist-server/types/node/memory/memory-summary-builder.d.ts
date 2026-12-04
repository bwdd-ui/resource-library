/**
 * Memory Summary Builder — 从 topic 记忆文件生成有预算上限的摘要正文
 *
 * 对齐 Codex「注入摘要而非仅索引」的读取链路：规则类（feedback）优先，
 * 直接给出正文摘录，供首轮 system-reminder 注入。
 */
export interface MemorySummaryOptions {
    /** 总预算，默认 4000 */
    maxChars?: number;
    /** 单条摘录，默认 600 */
    maxEntryChars?: number;
    /** 条数上限，默认 12 */
    maxEntries?: number;
}
/**
 * 构建记忆摘要正文。
 * 返回空串表示没有可用摘要（调用方不要输出空 section）。
 */
export declare function buildMemorySummary(memoryDir: string, options?: MemorySummaryOptions): Promise<string>;
