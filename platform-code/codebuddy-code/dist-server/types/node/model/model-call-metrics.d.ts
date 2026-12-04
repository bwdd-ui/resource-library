/**
 * 每次模型调用的耗时 / 首字延迟明细（#179641）。
 *
 * IDE 消息底栏的「输出速度 / 首字延迟」只能从 ACP `usage_update._meta.usage` 取数，
 * 而内核日志里的 `agent.model_call.completed`（duration_ms / time_to_first_token_ms /
 * result / attempt_no / finish_reason / model）此前没有通过协议下发。
 *
 * 这里把这几个字段按 **step + messageId** 聚合成 `usage.model_calls` 数组落到模型
 * 响应 usage 上：usage 会随 history 落盘、随 `usage_update` 帧与 `session/resume`
 * 回放一起出站，IDE 按现有「同 step 增量替换」逻辑消费即可，不需要额外通道。
 *
 * 语义要点：
 * - 一次模型调用可能被网关重试多次，每次尝试一条，按 `attempt_no` 升序；
 * - 失败 / 取消的调用没有 `output_tokens`，但 `duration_ms` 不为 0，消费方需要能区分；
 * - 字段缺失 = 未知，绝不补 0（老会话、老 harness 都缺，IDE 据此整块隐藏）。
 *
 * 客户端未声明 `_meta['codebuddy.ai'].modelCallMetrics` 时，下发侧会剥掉该字段，
 * 老客户端报文与改造前完全一致。
 */
/** `usage` 下的字段名：本次 step 的模型调用明细（每次 provider 尝试一条）。 */
export declare const MODEL_CALL_METRICS_USAGE_KEY: "model_calls";
export type ModelCallAttemptResult = 'success' | 'failed' | 'cancelled';
/** 一条模型调用尝试的明细。单位均为毫秒；缺失表示未知。 */
export interface ModelCallAttemptMetric {
    /** 第几次尝试，重试时递增（从 1 开始）。 */
    attempt_no: number;
    /** 请求发出 → 流结束（含 TTFT）。 */
    duration_ms: number;
    /** 请求发出 → 第一个输出 token；本次尝试没有 token 时不写。 */
    time_to_first_token_ms?: number;
    /** 本次尝试结果；失败 / 取消没有有效输出。 */
    result: ModelCallAttemptResult;
    /** 结束原因：tool_calls / stop / length ... */
    finish_reason?: string;
    /** 本次尝试实际使用的模型。 */
    model?: string;
    /** 本次尝试的输出 token；失败 / 取消通常缺失。 */
    output_tokens?: number;
}
/** 构造明细所需的最小 correlation 视图（避免和 model-message-correlation 形成运行时环）。 */
export interface ModelCallMetricsCorrelation {
    attemptNo?: number;
    attemptStartedAt?: number;
    firstTokenAt?: number;
    finishReason?: string;
    requestModelId?: string;
    retriedAttempts?: ReadonlyArray<{
        attemptNo: number;
        startedAt: number;
        firstTokenAt?: number;
        endedAt: number;
        error: {
            message: string;
            code?: string;
            status?: number;
        };
    }>;
}
export interface ModelCallMetricsCompletion {
    /** 流结束（或非流式响应拿到）的时刻。 */
    endedAt: number;
    /** 本次（最后一次）尝试的结果。 */
    result: ModelCallAttemptResult;
    /** 重试过的失败尝试结果；默认按 correlation.errorOf 分类。 */
    retriedResults?: ReadonlyArray<ModelCallAttemptResult>;
    finishReason?: string;
    model?: string;
    outputTokens?: number;
}
/**
 * 把一次模型调用的全部 provider 尝试整理成明细数组。
 *
 * `retriedResults` 由调用方按同一顺序给出（与 `correlation.retriedAttempts` 对齐）；
 * 缺省时按 `failed` 记，避免消费方把重试预算算进有效输出。
 */
export declare function buildModelCallAttemptMetrics(correlation: ModelCallMetricsCorrelation, completion: ModelCallMetricsCompletion): ModelCallAttemptMetric[];
/**
 * 把明细挂到 provider usage 对象上（就地写入，调用方负责保证对象随后被持久化 / 下发）。
 * 非对象或空数组时不写入，保持「缺失 ≠ 0」的语义。
 */
export declare function attachModelCallMetricsToUsage(usage: unknown, attempts: readonly ModelCallAttemptMetric[]): boolean;
/** 读取 usage 上的明细；老会话缺字段时返回 undefined，而不是空数组。 */
export declare function readModelCallMetrics(usage: unknown): ModelCallAttemptMetric[] | undefined;
/** 按需剥掉明细：未声明能力位的客户端报文与改造前完全一致。 */
export declare function stripModelCallMetrics(usage: Record<string, unknown>): Record<string, unknown>;
