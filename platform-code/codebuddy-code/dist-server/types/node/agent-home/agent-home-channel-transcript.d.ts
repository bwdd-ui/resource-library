/**
 * 频道 transcript（`channels/<id>.jsonl`）读写：一行一条，不进 JobStore；文件名 = channel.id。
 *
 * 从 directory.json 的模块里分出来：两个落盘物、两套纪律——directory.json 带锁原子写、
 * 读一次要清洗；transcript 默认 append-only，用户消息编辑/撤回走带锁的原子重写，读方免锁（唤醒/回执路径还只能同步读）。
 * 本模块 → directory 只 import type。
 */
import type { AgentHomeChannelSystemEvent } from './agent-home-channel-system-event';
import type { AgentHomeChannelMessage } from './agent-home-directory';
/** 频道 transcript：一行一条，不进 JobStore。文件名 = channel.id，不是显示名。 */
export declare function agentHomeChannelTranscriptPath(homeDir: string, channelId: string): string;
export declare function parseAgentHomeChannelTranscript(raw: string): AgentHomeChannelMessage[];
/** 读 jsonl，不拿 directory 锁。GET /messages 和入站回执共用。 */
export declare function readAgentHomeChannelMessagesSync(homeDir: string, channelId: string): AgentHomeChannelMessage[];
/**
 * 往频道 jsonl 投一行系统事件（如轮次收场）。投影纪律同任务板事件行：
 * 写失败不回滚、留审计（transcript_write_failed），绝不拦住主流程。
 */
export declare function appendAgentHomeChannelSystemEvent(input: {
    homeDir: string;
    channelId: string;
    event: AgentHomeChannelSystemEvent;
    text: string;
    now: number;
}): Promise<void>;
/**
 * 一行频道系统说明（没有结构化 systemEvent，界面直接显示 text）。
 * 用来告诉用户某个同事的实例没有拉起来，以及原因。
 */
export declare function appendAgentHomeChannelNotice(input: {
    homeDir: string;
    channelId: string;
    text: string;
    now?: number;
}): Promise<void>;
export type ChannelMessageMutation = 'edit' | 'retract';
/**
 * Apply a user-owned message mutation while keeping its id stable. The transcript
 * remains one JSONL record per message; an atomic rewrite avoids contradictory
 * visible rows and makes cursors reset cleanly after the file identity changes.
 */
export declare function mutateAgentHomeChannelMessage(input: {
    homeDir: string;
    channelId: string;
    messageId: string;
    mutation: ChannelMessageMutation;
    text?: string;
    now: number;
}): Promise<{
    ok: true;
    message: AgentHomeChannelMessage;
} | {
    ok: false;
    reason: 'not-found' | 'not-editable' | 'retracted' | 'invalid-text';
}>;
