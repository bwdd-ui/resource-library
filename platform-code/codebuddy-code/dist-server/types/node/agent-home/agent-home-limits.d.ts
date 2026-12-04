/** Agent Home 自治能力的配额与护栏：纯常量 + 纯校验，工具层与 HTTP 共用。 */
import type { AgentHomeDirectoryFile } from './agent-home-directory';
/** 同事总数上限（不含默认 Agent），对齐上游产品的 MAX_AGENTS_PER_USER。 */
export declare const MAX_AGENTS_PER_USER = 50;
/** 频道总数上限：每频道 1 transcript + 1 board + 1 侧栏项。 */
export declare const MAX_CHANNELS = 20;
/**
 * 成员数上限/下限的唯一来源（domain sanitize、HTTP controller、web-ui 共用一份。
 * 以前同一个数字在四五个文件里各写一遍，改一处就会漂）。
 */
/** 私信房（数据模型里的 group）成员 2–6。 */
export declare const GROUP_MIN_MEMBERS = 2;
export declare const GROUP_MAX_MEMBERS = 6;
/**
 * 频道成员下限，以及「频道最大成员数」设置（`codebuddy.agentHome.channelMaxMembers`）的缺省与取值范围。
 *
 * 用户可在设置页调整上限；生效值由 agent-home-settings 的 resolveAgentHomeChannelMaxMembers
 * 解析，建频道 / 邀请 / HTTP / Web UI 都读那一份，不要在调用处写死数字。
 * CHANNEL_MEMBERS_HARD_MAX 是任何配置都越不过的天花板：读盘清洗与轮次交棒跳数按它算，
 * 所以下调设置不会截断已有频道的成员表。
 */
export declare const CHANNEL_MIN_MEMBERS = 2;
export declare const CHANNEL_MAX_MEMBERS_DEFAULT = 12;
export declare const CHANNEL_MEMBERS_HARD_MAX = 20;
/** 把任意配置值归一成合法的频道上限：非整数 / 越界都回落缺省或钳到范围内。 */
export declare function normalizeChannelMaxMembers(value: unknown): number;
/** 单个频道任务板的任务上限。 */
export declare const MAX_TASKS_PER_CHANNEL = 50;
/**
 * 活板上留下的已完成任务。更老、且不再被验收 / 同批 / 依赖挡住的完成项，
 * 在下一次 create / dispatch 时腾出，避免 50 个名额被旧任务占满。
 * 完成记录仍在频道时间线里。
 */
export declare const DONE_TASKS_RETAIN = 8;
/**
 * 单行短字段（名字/标题/引擎/权限模式）长度上限。
 *
 * HTTP 入参截断（controller/groups）与 domain 落盘截断（建人/建频道）必须同数：
 * 以前 60 在 HTTP 的 NAME_MAX、COLLEAGUE_NAME_MAX、CHANNEL_NAME_MAX 各写一遍，
 * 改一处就漂（HTTP 先截一刀、domain 再截一刀，两边不一致时用户看到的名字会莫名其妙）。
 */
export declare const AGENT_HOME_NAME_MAX = 60;
/** 长文本（描述/发言正文/预览）长度上限，同样 HTTP 与 domain 共用一份。 */
export declare const AGENT_HOME_TEXT_MAX = 2000;
/**
 * 频道单条发言正文上限（网页输入 / SpeakInChannel / HTTP 共用一份）。
 *
 * 与 AGENT_HOME_TEXT_MAX 分开：那个管描述、任务正文这类短字段，2_000 够用；
 * 频道里贴日志、贴代码、贴大段需求是常态，共用 2_000 会在 HTTP 入口被
 * `asTrimmedString` 静默 slice 掉，用户看着自己的话被切还收不到任何提示。
 * 超限现在显式报错，不再裁剪。
 */
export declare const CHANNEL_MESSAGE_TEXT_MAX = 50000;
/** 任务标题长度上限（HTTP / domain / web-ui 输入框共用一份）。 */
export declare const TASK_SUBJECT_MAX = 200;
/** 单条任务最多几条引用。 */
export declare const TASK_REFS_MAX = 20;
/** 单条任务引用的值（路径 / 链接 / 提交号）长度上限。 */
export declare const TASK_REF_VALUE_MAX = 1024;
/** 单个频道附件体积上限（聊天场景常识值 20MB；服务端校验与 web-ui 选择器共用一份）。 */
export declare const CHANNEL_ATTACHMENT_MAX_BYTES: number;
/** 一条消息最多几个附件（服务端与 web-ui composer 共用一份）。 */
export declare const CHANNEL_ATTACHMENT_MAX_PER_MESSAGE = 4;
/** 唤醒预算：同一任务对同一个人的自动唤醒次数上限，超限标 stalled。 */
export declare const MAX_WAKE_PER_TASK_PER_AGENT = 5;
/**
 * 唤醒额度的「无限」哨兵：settings 里 `wakeBudgetPerTask: 0`（或缺省）= 不限次数。
 * JSON 无法存 Infinity，存取层一律用 0 哨兵，运行时经 expandWakeBudget 展开为
 * Infinity——Infinity 只存在于内存比较（planWake 的 used >= budget 恒 false），
 * 严禁写进 task / settings 落盘。
 */
export declare const WAKE_BUDGET_UNLIMITED = 0;
/** 有限额度的硬下限：设了上限就得真的能拦人，1 起步。 */
export declare const WAKE_BUDGET_HARD_MIN = 1;
/**
 * 归一化 settings 里的唤醒额度：正整数→本身；0/负数/小数/非数值/读失败→0（无限哨兵）。
 * 与 normalizeChannelMaxMembers 同型，但「非法值回落无限」是产品默认而非护栏。
 */
export declare function normalizeWakeBudget(value: unknown): number;
/** 0 哨兵 → 运行时 Infinity；正整数原样。只在内存比较用，不落盘。 */
export declare function expandWakeBudget(value: unknown): number;
/**
 * 成员互叫护栏（见 agent-home-channel-wake-guard）：每频道每窗口最多这么多次**自动**唤醒，
 * 超出就抑制（消息与未读照留，只是不叫人）。用户发言 / @ 点名 / 派单不受限。
 * 可用 env 覆盖：`CODEBUDDY_AGENT_HOME_WAKE_WINDOW_MS` / `CODEBUDDY_AGENT_HOME_WAKE_MAX`。
 */
export declare const CHANNEL_AUTO_WAKE_WINDOW_MS: number;
export declare const CHANNEL_AUTO_WAKE_MAX = 3;
export declare function channelAutoWakeWindowMs(): number;
export declare function channelAutoWakeMax(): number;
/** 投递合并窗：新信落盘后等这么久没有更新信，才叫醒一次（窗口内的信合并进同一轮）。 */
export declare const INBOX_MERGE_WINDOW_MS = 15000;
/** 同一会话两次「信触发」的模型请求之间的最小间隔：拆掉 AGENT_ENDED→37ms→下一轮的连环。 */
export declare const MIN_INCOMING_RUN_GAP_MS = 10000;
/** 每分钟「信触发」的模型请求上限（按会话滑窗）：即使护栏全被新内容穿透也封顶爆炸半径。 */
export declare const MAX_INCOMING_RUNS_PER_MIN = 6;
export declare function inboxMergeWindowMs(): number;
export declare function minIncomingRunGapMs(): number;
export declare function maxIncomingRunsPerMin(): number;
/**
 * 积压排水阈值：一次投递批里的聊天信达到这个数，触发源单列 backlog-drain
 * （协调者会话 mailbox 积压排水验收口径：N 封积压 → 恰 1 次 run、0 回执外发）。
 */
export declare const BACKLOG_DRAIN_MIN_BATCH = 5;
/**
 * 出站私信去重窗：同一发件方对同一收件人 5 分钟内完全同文的 MessageColleague 视为重复，
 * 不投递也不唤醒（对端同文回执是自激回路的燃料）。
 */
export declare const OUTBOUND_MAIL_DEDUP_WINDOW_MS: number;
export declare function outboundMailDedupWindowMs(): number;
/** 创建深度：默认 Agent 建的人 depth=0，其再建 +1；超过即拒。 */
export declare const MAX_CREATOR_DEPTH = 2;
/** escalate nudge 的默认「多久没动算卡住」阈值。 */
export declare const DEFAULT_NUDGE_STALE_MS: number;
/** create / dispatch 的 requestId 幂等窗口。 */
export declare const REQUEST_ID_WINDOW_MS: number;
/** 注入给成员的房间消息单条截断长度（轮次/条数上限见 channel-room-turn.ts）。 */
export declare const CHANNEL_TRANSCRIPT_MESSAGE_MAX = 8000;
/** 一次 dispatch 最多派几条（防止一次刷爆看板）。 */
export declare const MAX_DISPATCH_BATCH = 10;
export declare function countColleagues(directory: AgentHomeDirectoryFile): number;
export declare function countChannels(directory: AgentHomeDirectoryFile): number;
/** 建人前的配额判据：返回 true = 还能建。 */
export declare function canCreateColleague(directory: AgentHomeDirectoryFile): boolean;
/** 建频道前的配额判据：返回 true = 还能建。 */
export declare function canCreateChannel(directory: AgentHomeDirectoryFile): boolean;
/** 进程消失后跳过它的保护窗：交棒后 15s 内进程没在跑算"还在起"，不跳过。 */
export declare const ROOM_TURN_WATCHDOG_MIN_AGE_MS = 15000;
/** 当前这一棒的绝对上限。到点先重启当前发言人一次；已经重启过仍不回应就跳过这一棒，没有下一位或预算用尽才收场。 */
export declare const ROOM_TURN_MAX_AGE_MS: number;
/** 活着但迟迟不回：每 4 分钟催办一次。 */
export declare const ROOM_TURN_NUDGE_AFTER_MS: number;
/** 每人每棒最多催办 3 次；催满仍不回就按弃权推进队列。 */
export declare const ROOM_TURN_MAX_NUDGES = 3;
