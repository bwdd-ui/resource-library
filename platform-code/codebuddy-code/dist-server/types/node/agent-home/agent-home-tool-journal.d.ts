/**
 * 工具完成后的原始结果。进程内存里的交付最多留 32 条，重启就没了。
 * 这里按对话落盘：子 runner 记下父对话和根对话，回放时把还停在「进行中」
 * 或只剩一句成功的工具补成账本里的结果。
 */
export declare const TOOL_JOURNAL_OUTPUT_MAX = 200000;
export declare const TOOL_JOURNAL_MAX_BYTES: number;
export interface ToolJournalRecord {
    conversationId: string;
    parentConversationId?: string;
    rootConversationId: string;
    callId: string;
    toolName: string;
    status: 'completed' | 'failed';
    output: string;
    at: number;
}
export interface ToolJournalScope {
    conversationId: string;
    parentConversationId?: string;
    rootConversationId: string;
}
export declare function toolJournalDirectory(homeDir?: string): string;
export declare function toolJournalScope(input: {
    id?: string;
    meta?: {
        parentConversationId?: unknown;
        parentSessionId?: unknown;
        rootConversationId?: unknown;
    };
}): ToolJournalScope | undefined;
export declare function toolJournalPayload(result: unknown, error: unknown): {
    status: 'completed' | 'failed';
    output: string;
};
export declare function appendToolJournal(record: ToolJournalRecord, homeDir?: string): Promise<void>;
export declare function readToolJournal(conversationId: string, homeDir?: string): Promise<ToolJournalRecord[]>;
export declare function deleteToolJournal(conversationId: string, homeDir?: string): Promise<void>;
/** 回放时补上账本里的结果。已有正文的完成记录不动。 */
export declare function patchAcpUpdatesWithToolJournal(updates: readonly unknown[], records: readonly ToolJournalRecord[]): unknown[];
