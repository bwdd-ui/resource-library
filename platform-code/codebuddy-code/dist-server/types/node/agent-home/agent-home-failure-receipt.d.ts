/**
 * 同事一轮运行以失败收场时，主动告诉派活的主 Agent。
 *
 * 之前只有 MessageColleague list 才显示「last run failed」：派活方以为对方还在干，
 * 之后再发信也只回「delivered」，用户追问两次才发现（2026-11-03）。这里复用主 Agent
 * 邮箱这条既有回投通道（和同事主动汇报同一条路、同一个收件会话），不另开状态。
 */
/**
 * 同一个 job 连续失败时最多回执这么多次（成功一轮后由调用方清零）。第 1 次正常回执；第 2 次明确说
 * 「已连续失败，别直接重试」；之后不再回执——确定性失败（如超大上下文每轮都超时）时，
 * 「失败 → 回执唤醒主 Agent → 重派 → 再失败」会无限转圈，每圈都很贵。
 */
export declare const MAX_CONSECUTIVE_FAILURE_RECEIPTS = 2;
export declare function colleagueRunFailureNote(detail: string | undefined): string;
/**
 * 只对登记过归属的同事 job 生效（主会话 / 用户自己的会话 / 非 Agent Home 宿主一律跳过）。
 * 返回是否投了回执。
 */
export declare function notifyDelegatorOfColleagueRunFailure(input: {
    homeDir: string;
    jobId: string;
    sessionId?: string;
    detail?: string;
    /** 含本次在内的连续失败次数（默认 1）。超过 {@link MAX_CONSECUTIVE_FAILURE_RECEIPTS} 不再回执。 */
    consecutiveFailures?: number;
}): Promise<boolean>;
