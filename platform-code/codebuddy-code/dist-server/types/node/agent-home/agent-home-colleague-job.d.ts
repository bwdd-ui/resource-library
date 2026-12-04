/**
 * 同事的 job：还没开口的同事怎么被拉起来（招人 / 叫醒两处共用）。
 *
 * 从 agent-home-channel-wake 挪出来——唤醒模块只该负责「叫谁、怎么投递」，
 * 不该顺带管"给一个人起 job、写 primaryJobId"。这里只做创建侧的事：
 * 锁内规划 → 锁外 spawn → 锁内认领（拿不到就回收刚起的 job）。
 *
 * 不要写 channel.id 进 jobAssignments；默认 Agent / 极简不走这里。
 */
import type { IDaemonProcessManager } from '@genie/cbc-daemon';
import { type AgentViewActionDeps } from '../agent-view/agent-view-actions';
import type { IJobStore } from '../agent-view/agent-view-protocol';
import { type AgentHomeDirectoryFile, type AgentHomeProfile } from './agent-home-directory';
/**
 * 「现在能不能给这个人起 job」的唯一判据（规划阶段与锁外 spawn 后的认领阶段共用）。
 *
 * 认领阶段要再问一次，是因为锁外 spawn 期间目录可能已经变了（别人先给他起了 job /
 * 他被删了 / 被改成极简）。两处必须同一组条件，否则会出现"规划说能起、认领说不行"
 * 的错配——那正是回收分支存在的原因。
 */
export type ColleagueJobVerdict = {
    kind: 'spawn';
    profile: AgentHomeProfile;
} | {
    kind: 'existing';
    id: string;
} | {
    kind: 'blocked';
};
export declare function planColleagueJob(directory: AgentHomeDirectoryFile | undefined, agentId: string): ColleagueJobVerdict;
/**
 * 幽灵对账循环（目录锁内调用，就地清理传入的目录副本；调用方负责在真的清到东西时落盘）。
 *
 * 为什么是循环：同一人名下可能攒了不止一条幽灵——每次 Run 被删都会留一条映射。
 * 只清一条时 planColleagueJob 会解出**下一条**幽灵 id，ensure 把它当 existing 原样返回，
 * 调用方拿它投递/重启照样失败。每轮 forgetJobId 至少摘掉一条映射（清不动就原样交回判据），
 * 必然收敛；清完仍解不出来 = 名下确实有多个存活 Run 的歧义 → blocked。
 */
export declare function reconcileGhostJobIds(input: {
    directory: AgentHomeDirectoryFile;
    agentId: string;
    /** 由调用方注入（真实现读 JobStore；spec 直接给判定表）。 */
    isGhost: (jobId: string) => Promise<boolean>;
}): Promise<{
    verdict: ColleagueJobVerdict;
    cleaned: string[];
}>;
export declare function ensureAgentHomeColleagueJob(input: {
    homeDir: string;
    agentId: string;
    store: IJobStore;
    processManager: AgentViewActionDeps['processManager'];
    logDir?: string;
}): Promise<string | undefined>;
/**
 * 给还没开过会话的同事的私信（#13）：发信方在 job worker 里时不能自己 fork（同事 job 一律
 * canRespawn=false，避免双 fork），信先落到这里，由宿主进程（wake broker 的 2s tick）起会话后投递。
 * 落盘 = 宿主重启也不丢；起会话失败票留在盘上，按退避重试。
 */
export declare function agentHomeJoblessMailDir(homeDir: string): string;
export declare function queueJoblessColleagueMail(input: {
    homeDir: string;
    agentId: string;
    text: string;
    fromAgentId?: string;
    privateData?: true;
}): Promise<string>;
interface JoblessMailTicket {
    agentId: string;
    text: string;
    fromAgentId?: string;
    privateData?: true;
    at: number;
    path: string;
}
export declare function peekJoblessColleagueMail(homeDir: string): Promise<JoblessMailTicket[]>;
/** 起会话失败后的退避：同一个人 30s 内不再重试，避免 2s tick 每次都 fork 一遍失败的进程。 */
export declare const JOBLESS_SPAWN_RETRY_MS = 30000;
/** 单测用：清空退避表（模块级状态）。 */
export declare function resetJoblessMailBackoffForTests(): void;
/**
 * 消费待起会话的私信：按人分组，先 ensure 出 job（招人同一条路，含幽灵对账），再按入队顺序投进它的收件箱。
 * - 起不了（默认 Agent / 极简 / 已删除 / 名下多个存活 Run 的歧义）：如实丢票并记 wake_skipped，不无限重试；
 * - spawn 抛错：票留在盘上，记 wake_skipped(spawn-failed)，按退避重试；
 * - 投递成功记 wake_queued（只代表已入箱，会话真正收下由对方记 job_inbox_acked）。
 * 返回本次投出去的信数。
 */
export declare function drainJoblessColleagueMail(input: {
    homeDir: string;
    store: IJobStore;
    processManager: IDaemonProcessManager;
    logDir?: string;
    now?: number;
    log?: (message: string) => void;
    /** 单测接缝：默认走 ensureAgentHomeColleagueJob。 */
    ensureJob?: (agentId: string) => Promise<string | undefined>;
}): Promise<number>;
export {};
