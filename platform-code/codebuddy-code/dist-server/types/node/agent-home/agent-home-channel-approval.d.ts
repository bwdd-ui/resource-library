/**
 * 同事进程在等工具权限或 AskUserQuestion 时，往他所在的频道发一张可点选卡片。
 *
 * - 工具权限：允许 / 拒绝 → resolveApproval
 * - AskUserQuestion：题干 + 选项 → respondToWidget（entryId = callId），同事侧 doneAsk 放行
 *
 * 点选仍是普通用户发言（replyTo 指向这张卡）。找不到频道就什么都不发，
 * 调用方（状态汇报器）不会看到异常。
 */
import { type TaskBridgeControl } from './agent-home-task-bridge';
export interface PublishChannelToolApprovalInput {
    homeDir: string;
    jobId: string | undefined;
    sessionId: string;
    /** pending$.sourceSessionId。只有发起审批的就是这个会话才发卡。 */
    sourceSessionId: string;
    rawItem: unknown;
    /** 同事同时在多间频道时，用最近一封频道信定位；对不上就当找不到。 */
    history?: readonly unknown[];
}
/** rawItem.callId，空则用 id。收件箱控制必须原样带上这个值。 */
export declare function channelApprovalCallId(rawItem: unknown): string | undefined;
/** 把 rawItem.arguments 收成频道卡可读摘要；敏感 key 脱敏，过长截断。 */
export declare function channelApprovalToolDetail(rawItem: unknown): string | undefined;
export declare function channelApprovalDecision(text: string): 'allow' | 'deny' | undefined;
export declare function channelApprovalControl(approval: {
    callId: string;
}, text: string): Extract<TaskBridgeControl, {
    method: 'resolveApproval';
}> | undefined;
export declare function channelApprovalAlreadyPosted(messages: readonly {
    id: string;
    kind?: string;
    toolApproval?: unknown;
}[], jobId: string, callId: string): boolean;
/**
 * 往同事所在频道追加一张审批卡。同一个 call 已有卡则不再发。
 * 没有频道、不是这个会话发起的审批、或写失败，都静默返回。
 */
export declare function publishChannelToolApproval(input: PublishChannelToolApprovalInput): Promise<void>;
/** 用户发言已经落盘。replyTo 是审批卡、正文是允许/拒绝时，把决定写进同事收件箱。 */
export declare function deliverChannelApprovalReply(input: {
    homeDir: string;
    channelId: string;
    replyTo: string;
    text: string;
}): Promise<boolean>;
/** Ask 卡带 toolAsk，或选项里没有成对的允许/拒绝。 */
export declare function isChannelAskCard(message: {
    toolAsk?: unknown;
    widget?: {
        options?: readonly {
            label?: string;
            value?: string;
        }[];
    };
} | undefined): boolean;
