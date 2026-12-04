import type { Session } from './session-protocol';
/**
 * Shared retry-budget predicate for stream timeout auto-retry.
 *
 * `interruption-service` and `session-manager` must agree on this predicate so
 * terminal results are suppressed only while a retry will actually be scheduled.
 */
export declare function hasExhaustedStreamTimeoutRetryBudget(session: Session, isFirstTokenTimeout: boolean): boolean;
/** 清零流超时与首 token 超时两份恢复额度，返回清零前的值供日志使用。 */
export declare function resetStreamTimeoutRetryBudgets(session: Session): {
    streamTimeout: number;
    firstTokenTimeout: number;
};
/**
 * `finish_reason=error` 且没有可用输出的两种空流：reasoning-only 与 no-token。
 * placeholder（空 200 / 心跳帧）仍是会话层终态，由拦截器切一次备站。
 *
 * 额外的时长闸门（#132616）：这两种 kind 之所以可重试，前提是「上游瞬时失败」——秒级
 * 空响应重跑一次大概率就好了。但当这条流已经跑满上游的硬时限才收到 error 时，前提不成立：
 * 同一段 prompt 重跑必然再次跑满同一个时限。实测 7 个会话全部重试、全部再次撞墙、0 次恢复，
 * 而 `#130098` 把预算从 1 提到 3 之后，同样的输入会从 2×900s 变成 4×900s ≈ 60 分钟静默。
 * 重试的期望收益不随 elapsed 增长，成本却线性增长，所以按 elapsed 收口。
 */
export declare function isRetryableEmptyStreamError(error: unknown): boolean;
/**
 * Empty 200 / placeholder-only：拦截器最多切一次备站，会话层终态（#115866）。
 * reasoning-only / no-token + finish_reason=error：上游瞬时失败，按 error 预算重试；
 * 已烧满上游硬时限的那些除外，见 {@link isRetryableEmptyStreamError} 的时长闸门（#132616）。
 * 流空闲超时 / 首 token 超时：按各自的超时预算重试。
 */
export declare function shouldAutoRetryStreamTimeout(session: Session, error: unknown): boolean;
/**
 * 为一次流错误恢复认领额度，返回序号（1-based）；不可重试或已耗尽返回 `undefined`。
 * 调用方必须先用 {@link shouldAutoRetryStreamTimeout} 判定，本函数只负责同步认领。
 */
export declare function claimStreamRecoveryAttempt(session: Session, error: unknown): number | undefined;
/** 认领后没有真正发起恢复时退回额度。 */
export declare function releaseStreamRecoveryAttempt(session: Session, error: unknown): void;
export declare const STREAM_ERROR_COMPACT_COUNT_META_KEY = "streamErrorCompactRecoveryCount";
/**
 * 超大上下文下的空流 / 首 token 超时，是否先压缩再重试。
 *
 * 实测（2026-11-03）：同一模型其它会话全天 0 次空流，唯独上下文涨到 32 万 token 的那个会话，
 * 之后的请求全部空流 / 首 token 超时，原样重试同样体积的请求永远过不去；体积降下来后的请求
 * 立即恢复。autoCompact 按大窗口算阈值，32 万远未触发；PTL 自愈也只认 400。
 * 模型对这份上下文已经不返回，所以这里的压缩只走工程压缩（engineeringOnly），不发模型摘要请求。
 *
 * 调用时机：本次失败的恢复额度已认领之后（计数已含本次）。
 */
export declare function shouldCompactBeforeStreamRetry(session: Session, error: unknown, contextTokens: number): boolean;
/** 记一次「流错误压缩恢复」；只在新的外部用户请求开始时清零（见 user-request-boundary）。 */
export declare function markStreamErrorCompactRecovery(session: Session): void;
/** bg 长会话线性增长压缩：一个外部用户请求内至多一次（user-request-boundary 重置）。 */
export declare const BG_LINEAR_COMPACT_COUNT_META_KEY = "bgLinearGrowthCompactCount";
/** 线性增长触发线缺省 30 万 token：80% 大窗线（~68.8 万）只是兜底，这条才是 bg 成本主杠杆（t39）。 */
export declare const BG_LINEAR_COMPACT_DEFAULT_TOKENS = 300000;
/** CODEBUDDY_BG_LINEAR_COMPACT_TOKENS 覆盖触发线；传 0 关闭线性触发。 */
export declare function resolveBgLinearCompactTokens(): number;
/**
 * bg 长会话线性增长触发判定（纯函数）：仅 ownBgJobWorker 主会话生效；tokenCount 达到
 * 触发线且本请求未用过，即先于 80% 大窗兜底线出手（t39：线性堆积在错误发生前就该收口）。
 */
export declare function shouldCompactBgLinearGrowth(input: {
    ownBgJobWorker: boolean;
    isSubAgent: boolean;
    tokenCount: number;
    thresholdTokens: number;
    countInRequest: number;
}): boolean;
/** 记一次线性增长压缩；新的外部用户请求开始时重置（user-request-boundary）。 */
export declare function markBgLinearCompactRecovery(session: Session): void;
/** 本外部用户请求内已用掉的线性增长压缩次数。 */
export declare function readBgLinearCompactCount(session: Session): number;
//# sourceMappingURL=stream-timeout-retry-budget.d.ts.map