/**
 * 频道记录的只读窗口（ChannelTasks action=history）：给不在频道里的主智能体（分身）
 * 和成员按需回看 transcript —— 光看看板和负责人转述会漏掉私信委派、误派重复劳动（#12）。
 *
 * 只读：不写 transcript、不推进轮转、不唤醒任何人。复用 channel-transcript-page 的
 * 分页读取（按 256KB 窗口倒读），不整文件读进内存。
 */
import type { AgentHomeChannelMessage, AgentHomeDirectoryFile } from './agent-home-directory';
export declare const CHANNEL_HISTORY_DEFAULT_LIMIT = 30;
export declare const CHANNEL_HISTORY_MAX_LIMIT = 100;
export interface ChannelHistoryWindow {
    messages: AgentHomeChannelMessage[];
    /** 还有更早的记录时：下一页的匹配消息 id，传回 before 继续往前读。 */
    older?: string;
    /** Opaque transcript page cursor for sparse filters that exhausted a page without a match. */
    olderCursor?: string;
    /** 传入的 before 游标在可读范围内没找到。 */
    cursorNotFound?: boolean;
}
export interface ChannelPinnedMessages {
    messages: AgentHomeChannelMessage[];
    /** False only when repeated transcript replacement prevented a consistent scan. */
    complete: boolean;
}
/**
 * Read every requested pinned row without applying the model history window
 * limit. Pinned decisions are a separate sink; a channel can have more than
 * 100 pins even though ordinary history pages intentionally cap at 100 rows.
 */
export declare function readChannelPinnedMessages(input: {
    homeDir: string;
    channelId: string;
    pinnedMessageIds: readonly string[];
}): Promise<ChannelPinnedMessages>;
/** Stable machine-facing projection for callers that need to filter or persist rows
 * without scraping the human-readable history rendering. The default ChannelTasks
 * response remains text for backwards compatibility. */
export interface ChannelHistoryStructuredResult {
    records: Array<Omit<AgentHomeChannelMessage, 'kind'> & {
        kind: ChannelHistoryKind;
    }>;
    older?: string;
    olderCursor?: string;
    cursorNotFound?: boolean;
    kind?: ChannelHistoryKind;
    pinnedOnly?: boolean;
}
export declare function formatChannelHistoryStructured(input: {
    window: ChannelHistoryWindow;
    kind?: ChannelHistoryKind;
    pinnedOnly?: boolean;
}): ChannelHistoryStructuredResult;
export type ChannelHistoryKind = 'message' | 'task' | 'system';
export declare function clampChannelHistoryLimit(limit: number | undefined): number;
/** 取 `before`（消息 id 或 #短地址）之前最近的 limit 条；不传 before = 最新的 limit 条。 */
export declare function readChannelHistoryWindow(input: {
    homeDir: string;
    channelId: string;
    limit?: number;
    before?: string;
    beforeCursor?: string;
    kind?: ChannelHistoryKind;
    pinnedMessageIds?: readonly string[];
}): Promise<ChannelHistoryWindow>;
/** 渲染成给模型读的纯文本：一行一条，带短地址、时间、说话人；任务板事件行单独标出。 */
export declare function formatChannelHistory(input: {
    channelName: string;
    window: ChannelHistoryWindow;
    directory: AgentHomeDirectoryFile;
    filterDescription?: string;
}): string;
