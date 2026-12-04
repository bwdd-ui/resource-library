/**
 * 后台记忆提取子 Agent 的提示词
 *
 * 每轮对话结束后，由提取子 Agent 回看最近的消息，把值得长期保留的内容写进记忆目录。
 */
/**
 * 构建提取 prompt（个人记忆模式）
 */
export declare function composeMemoryExtractionPrompt(newMessageCount: number, existingMemories: string): string;
