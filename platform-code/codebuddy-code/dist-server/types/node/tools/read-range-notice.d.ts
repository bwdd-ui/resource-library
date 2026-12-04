/**
 * Read 工具的「本次读取范围」提示（模型可见，挂在 ToolResult.context 上）。
 *
 * 对齐 Claude Code 的 PARTIAL view 文案：每次成功读取都能读到
 * 「读到了第几行到第几行 / 全文共多少行（或明确 unknown）/ 下一步该用什么
 * offset、limit」，而不是只有发生截断时才给一句笼统的 `Output truncated`。
 * 这样模型才能稳定建立文件行数模型，不必靠「返回行数是否等于 limit」反推。
 *
 * Issue #179730。
 */
/**
 * 提示里展示的文件路径。
 *
 * 工作目录内用相对路径（好读、和工具的入参一致）；工作目录外直接给绝对路径。
 * 不能对工作目录外的文件调 `getRelativePath`：`/tmp/x` 这类路径会退化成
 * `../../../../../tmp/x` 的长 `../` 链，模型容易判断错文件位置（PR #179861 评审）。
 * Claude Code 的 PARTIAL view 提示同样用解析后的绝对路径。
 */
export declare function formatReadNoticePath(absolutePath: string, workDir?: string): string;
export interface ReadRange {
    /** 展示用路径：工作目录内为相对路径，工作目录外为绝对路径。 */
    filePath: string;
    /** 本次返回的第一行（1-based）。 */
    startLine: number;
    /** 本次返回的行数。 */
    numLines: number;
    /** 文件总行数；undefined 表示本次无法得知（如大文件流式读取在窗口处停下）。 */
    totalLines?: number;
    /** 文件字节数；undefined 表示通道拿不到（如 ACP 只回内容）。 */
    fileSize?: number;
    /** 窗口之后还有行。 */
    omittedLines: boolean;
    /** 有行超过单行长度上限、被原地截断。 */
    shortenedLines: boolean;
    shortenedLineCount?: number;
    maxLineLength?: number;
    /** token 上限降级为部分视图时，本次内容的估算 token 与上限。 */
    tokenCount?: number;
    maxTokens?: number;
}
/**
 * 生成一条模型可见的范围提示：完整读取给出区间与总量，部分读取给出
 * `[Truncated: PARTIAL view — ...]` 以及可执行的下一步。
 */
export declare function buildReadRangeNotice(range: ReadRange): string;
