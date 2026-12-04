/**
 * 交给同事的活，对方新出现的文本、卡片、审批和权限询问按条目回到发起它的主会话。
 * 早于这条 job 的历史只做基线，不回放；交出去之后才出现的条目，第一次看见也寄回。
 * 失败或中断只补一句。
 * 打断、批准、填卡片写进同事收件箱，由同事进程沿同一条收件链路执行。
 * 主会话自己的审批弹窗、提问卡，以及停止交出去的同事 job，走同一条收件箱。
 */
import { type AgentHomeChannelMessage, type AgentHomeDirectoryFile } from './agent-home-directory';
export interface OriginAskOption {
    label: string;
    description?: string;
}
export interface OriginAskQuestion {
    question: string;
    header?: string;
    options: OriginAskOption[];
}
/** 发起侧能直接答的提问卡。题干和选项来自同事会话上的 AskUserQuestion。 */
export interface OriginAskCard {
    type: 'ask';
    entryId?: string;
    jobId?: string;
    questions: OriginAskQuestion[];
}
export declare function askCardFromToolRaw(raw: {
    name?: string;
    arguments?: unknown;
}): OriginAskCard | undefined;
export declare function answersForAskCard(value: string, questions: readonly {
    question?: string;
}[]): Record<string, string>;
/**
 * DeferExecuteTool 的参数是 { toolName, params }：真正要展示 / 解析的内容在 params 里。
 * 保留 toolName，卡片才看得出实际是哪个工具。
 */
export declare function deferredToolArguments(value: Record<string, unknown> | undefined): Record<string, unknown> | undefined;
export interface TaskBridgeEntry {
    id: string;
    kind: 'text' | 'widget' | 'auto-review-approval' | 'local-tool-permission';
    message: Record<string, unknown>;
    /** 条目时间（ms）。早于 job 创建时间的算旧历史，不回放。 */
    at?: number;
}
export interface TaskBridgeMail {
    messageId: string;
    text: string;
    summary: string;
}
export type TaskBridgeControl = {
    privateData?: true;
} & ({
    method: 'interrupt';
} | {
    method: 'resolveApproval';
    id: string;
    decision: 'allow' | 'allowAll' | 'deny' | 'rejectAndExitPlan';
} | {
    method: 'respondToWidget';
    entryId: string;
    value: string;
} | {
    method: 'dismissWidget';
    entryId: string;
});
interface BridgeState {
    baseline: string[];
    sent: Record<string, string>;
    closed: boolean;
}
export declare function projectTaskBridgeEntry(item: unknown): TaskBridgeEntry | undefined;
export declare function planTaskBridgeRelay(input: {
    fromAgentId: string;
    fromName?: string;
    entries: readonly TaskBridgeEntry[];
    state?: BridgeState;
    outcome?: 'failed' | 'interrupted';
    /**
     * job 创建时间（ms）。缺省时第一次看见的历史整段做基线。
     * 有创建时间时，只有能证明早于它的条目做基线；没有时间戳的不算旧历史。
     */
    openedAt?: number;
}): {
    state: BridgeState;
    mails: TaskBridgeMail[];
};
export declare function formatTaskBridgeControl(control: TaskBridgeControl): string;
export declare function parseTaskBridgeControl(text: string): TaskBridgeControl | undefined;
export declare function applyTaskBridgeControl(session: {
    abortController?: {
        abort: (reason?: unknown) => void;
    };
    meta?: Record<string, unknown>;
}, control: TaskBridgeControl): void;
export declare function settleTaskBridgeApproval(control: Extract<TaskBridgeControl, {
    method: 'resolveApproval';
}>, pending: {
    callId: string;
    approve: (decision: 'allow' | 'allowAll') => void;
    reject: (decision: 'deny' | 'rejectAndExitPlan') => void;
} | undefined): boolean;
/** 卡片的答案按房间规则落成一条引用它的用户发言，对话框据此算已答。 */
export declare function answerTaskBridgeWidget(homeDir: string, entryId: string, value: string): Promise<boolean>;
/** 打断、批准、填卡片写进同事收件箱，由同事进程沿同一条收件链路执行。 */
export declare function postTaskBridgeControl(homeDir: string, jobId: string, control: TaskBridgeControl): Promise<void>;
/**
 * 用户在频道里对交出去的活做决定：引用卡片是填卡或批准，正文若已是控制信封则原样转发。
 * 普通闲聊不写收件箱。
 */
export declare function taskBridgeControlForUserSpeech(input: {
    text: string;
    replyTo?: string;
    mentionAgentIds?: readonly string[];
    messages: readonly AgentHomeChannelMessage[];
    directory: AgentHomeDirectoryFile;
}): {
    jobId: string;
    control: TaskBridgeControl;
} | undefined;
/** 把上面的决定写进同事 job 收件箱。没有可识别的决定时什么都不写。 */
export declare function forwardTaskBridgeUserSpeech(input: {
    homeDir: string;
    channelId: string;
    text: string;
    replyTo?: string;
    mentionAgentIds?: readonly string[];
    directory: AgentHomeDirectoryFile;
}): Promise<void>;
/**
 * 主会话自己的 ACP 审批弹窗或提问卡：允许、拒绝、回答写成同事收件箱里的控制。
 * 正文不是控制信封也发。同事进程自己点的那一下不写第二封。
 * 对不上同事会话、也不是已经寄回的那条 call，什么都不写。
 */
export declare function forwardTaskBridgeAcpDecision(input: {
    sessionId: string;
    toolCallId: string;
    decision: 'allow' | 'deny' | 'allowAll' | 'rejectAndExitPlan';
    answers?: Record<string, string | string[]>;
    toolName?: string;
    homeDir?: string;
}): Promise<boolean>;
/**
 * 停止按钮停的是交出去的同事 job 时，写一条 interrupt。
 * 已经停过的不再写，避免下次拉起时把旧打断再执行一遍。
 */
export declare function postHandedOffJobInterrupt(input: {
    homeDir: string;
    jobId: string;
    originSessionId?: string;
    lifecycle?: string;
}): Promise<boolean>;
export declare function relayColleagueHistory(session: {
    id: string;
    history?: readonly unknown[];
    pendingBridgeEntries?: readonly TaskBridgeEntry[];
    meta?: Record<string, unknown>;
}, homeDir?: string): Promise<void>;
export {};
