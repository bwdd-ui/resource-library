/**
 * 主 Agent 的记忆说明
 *
 * 构建结构化记忆系统的 prompt 指导文本。
 */
/**
 * 截断 MEMORY.md 内容到行数和字节数限制
 */
export declare function capMemoryIndexContent(raw: string): {
    content: string;
    lineCount: number;
    /** UTF-16 code units 长度，作为近似字节数使用 */
    charCount: number;
    lineCapReached: boolean;
    charCapReached: boolean;
};
/**
 * 构建记忆系统行为指导文本（不含 MEMORY.md 内容）
 *
 * @param displayName 显示名称（如 "Long-term memory"）
 * @param memoryDir 记忆目录路径
 * @param projectId 项目 ID
 * @param extraGuidelines 额外指导（可选）
 */
export declare function assembleMemoryGuideLines(displayName: string, memoryDir: string, projectId: string, extraGuidelines?: string[]): string[];
/**
 * 构建完整的记忆 prompt（含 Memory summary + MEMORY.md 内容）
 *
 * 顺序为：指导语 → Memory summary → MEMORY.md。
 * 进程级 kill-switch：`CODEBUDDY_MEMORY_SUMMARY=0` 时跳过 summary（默认开启）。
 * summary 为空时不输出该 section。
 */
export declare function composeMemorySystemPrompt(params: {
    displayName: string;
    memoryDir: string;
    projectId: string;
    extraGuidelines?: string[];
}): Promise<string>;
