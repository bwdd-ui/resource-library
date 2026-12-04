/**
 * 审计落点：建人/建频道/任务转换/唤醒投递都往 `agent-home/audit.jsonl` 追一行。
 * 审计失败不影响主流程；1MB 轮转 .old（读回要连 .old 一起读，见 readAgentHomeAudit）。
 */
export type AgentHomeAuditType = 'colleague_created' | 'channel_created'
/** 同一批人的频道已存在，复用了它。 */
 | 'channel_reused'
/** 用户或生命周期清理解散频道。 */
 | 'channel_dissolved'
/** Channel display name changed through the directory surface. */
 | 'channel_renamed'
/** 删除 lead 后从剩余成员中确定性选出新 lead。 */
 | 'lead_elected'
/** 用户或 lead 显式把频道编排权转移给另一名成员。 */
 | 'lead_transferred'
/** Agent 档案被删除（job/session 映射已摘除）。 */
 | 'agent_deleted' | 'channel_member_added'
/** Channel member removed through an explicit membership mutation. */
 | 'channel_member_removed'
/** One or more channel members had their wake mute state changed. */
 | 'channel_member_mute_changed'
/** ChannelGovernance mutation committed to the durable projection. */
 | 'channel_governance_transition' | 'channel_member_invited' | 'channel_member_invite_accepted' | 'channel_member_invite_rejected' | 'channel_member_left' | 'channel_lead_transferred' | 'channel_paused' | 'channel_resumed' | 'channel_draining_started'
/** 已确认的 purge 在物理落盘前失败：dissolve 已回滚，频道回到原生命周期。 */
 | 'channel_dissolve_rolled_back'
/** t-s1 风暴闸门拦截留痕（merge-window / min-gap / rate-cap，60s 节流/原因）。 */
 | 'incoming_run_throttled'
/** t-s1 出站同文去重命中留痕（MessageColleague 副作用前置拦截）。 */
 | 'outbound_mail_suppressed' | 'channel_archived' | 'channel_restored' | 'channel_purged' | 'channel_task_policy_applied'
/** User message edited or retracted while retaining its stable id. */
 | 'channel_message_mutated'
/** A channel message was added to or removed from the decision sink. */
 | 'channel_message_pinned'
/** 旧版写法，语义同 wake_queued（只代表已入箱）；新代码不再写。 */
 | 'wake_delivered'
/** 信已写进对方活着的 job 收件箱 = 已入箱，不代表已投进会话；真正投递见 job_inbox_acked。 */
 | 'wake_queued'
/** 同一棒太久没回，又催了一次（对齐上游 ack 重投）。 */
 | 'wake_nudged'
/** 当前发言人超时或进程消失：先重启并再投一次，而不是立刻收场。 */
 | 'wake_restarted'
/** 旧轮次成员的回包被丢掉：当前 room turn 的回应人里没有他。 */
 | 'stale_speech_dropped' | 'wake_skipped'
/** 信已持久化，但目标进程尚未拉起；与真正 skipped 分开。 */
 | 'wake_deferred'
/** job inbox 有待处理消息，但会话尚不满足消费条件。 */
 | 'job_inbox_waiting'
/** job inbox 已认领一批消息，准备交给会话运行时。 */
 | 'job_inbox_processing'
/** job inbox 批次已由会话运行时接收并确认。 */
 | 'job_inbox_acked'
/** job inbox 投递或确认失败，消息保留等待重试。 */
 | 'job_inbox_retrying'
/** busy 会话中的旧消息越过让位上限，插入队列投递。 */
 | 'job_inbox_busy_yield'
/** worker 实际会话与 state.sessionId 长期对不上：已把 state 改成 worker 的会话，信随后投递。 */
 | 'job_inbox_session_rebound'
/** 自动链被互叫护栏挡下（同轮去重 / 窗口限速）：消息照留，只是不叫人。 */
 | 'wake_throttled'
/** 任务完成 / 批次完成直接回报主 Agent：写了一封进主邮箱。 */
 | 'main_mail_enqueued'
/** 目录（预览/未读）写失败：jsonl 已落，但侧栏可能落后，留痕便于排查。 */
 | 'directory_write_failed'
/** Channel speech could not store its trigger on the route ledger. The message itself is already on the transcript. */
 | 'route_intake_failed'
/** 任务板写失败：什么都没改（写在投影之前），换领域错误码 BOARD_WRITE_FAILED 返回。 */
 | 'board_write_failed'
/** 事件行投影写失败：板已更新、时间线少这一行，不留痕就无从排查。 */
 | 'transcript_write_failed'
/** A route was accepted but its nested task creation was queued for replay. */
 | 'route_task_create_pending'
/** A pending transcript projection replay failed and remains queued. */
 | 'transcript_retry_failed'
/** 主 Agent 邮箱里有认不出来的信：已隔离（不删），留痕说明为什么没投。 */
 | 'main_mail_quarantined'
/** 绑定回执路由失效：信已隔离，任务板同步进入 undeliverable。 */
 | 'main_mail_parked'
/** 投给主会话成功（信已进历史 + 跑起一轮）：留痕带信龄与目标会话，排查"投给谁"用。 */
 | 'main_mail_delivered'
/**
 * 暂时不投（信留在盘上，不删不丢）：全新会话没开口 / 该投给别的活跃会话 / 旧信等用户在。
 * fields.reason = hold-targeted-session | hold-no-user-turn | hold-other-session | hold-stale。
 */
 | 'main_mail_held'
/** 旧格式（无 message_id）的信已在历史里：只跳过不删（判等会回落到正文，删了可能永久丢信）。 */
 | 'main_mail_skipped_legacy'
/** 协调侧单次单向改判：原裁定被就地改写并留痕（verdict_amendments）。 */
 | 'verdict_ruling_amended';
export interface AgentHomeAuditEvent {
    type: AgentHomeAuditType;
    at: number;
    /** 发起者 agentId；用户操作 = 'user'。 */
    actorAgentId?: string;
    channelId?: string;
    taskId?: string;
    messageId?: string;
    /** 事件主体（被建的人 / 被唤醒的人）。 */
    targetAgentId?: string;
    fields?: Record<string, unknown>;
}
/** First-class governance events keep their own audit type. Other transitions stay wrapped. */
export declare function agentHomeGovernanceAuditType(eventType: string): AgentHomeAuditType;
export declare function agentHomeAuditPath(homeDir: string): string;
export declare function appendAgentHomeAudit(homeDir: string, event: Omit<AgentHomeAuditEvent, 'at'> & {
    at?: number;
}): Promise<void>;
/**
 * 免锁读审计（配额判据 / 排查）。坏行跳过。
 *
 * 轮转后事件会分在两个文件里（上一段在 `.old`），只读主文件会让"最近一小时建了几次"
 * 这类窗口判据在轮转那一刻凭空少一段。按时间顺序读：先 .old 再主文件。
 *
 * 当前生产代码没有调用方：留着给排查 / 未来的导出入口用（审计行写了没人读等于没写）。
 */
export declare function readAgentHomeAudit(homeDir: string): Promise<AgentHomeAuditEvent[]>;
