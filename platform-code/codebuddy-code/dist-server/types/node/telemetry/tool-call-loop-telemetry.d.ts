import type { ToolCallLoopEventKind, ToolCallLoopEvidence } from '../../vendor/cbc-core/node/index.js';
import { Session } from '../../vendor/cbc-core/node/index.js';
import { type EventService, type Logger } from '@genie/telemetry';
export type { ToolCallLoopEventKind, ToolCallLoopEvidence } from '../../vendor/cbc-core/node/index.js';
/**
 * 上报工具调用循环事件（loop_suspected / loop_continue / loop_auto_continue / loop_jev_dismissed / loop_detected）。
 *
 * 看板口径：
 * - 弹窗次数 = `loop_suspected`。只在弹窗展示时上报，与 `auto_continue`、`jev_dismissed` 互斥。
 * - 继续率 = `loop_continue / loop_suspected`，停止率 = `loop_detected / loop_suspected`。
 * - 规则命中 = `loop_suspected + loop_auto_continue + loop_jev_dismissed`。
 *   一次弹窗会再记 continue 或 detected，不要把五个事件加总当命中次数。
 * - jev 放行率 = `loop_jev_dismissed / 规则命中`。
 *
 * `continue` 与 `auto_continue` 必须分开：前者是用户在弹窗上点了继续，后者是压根没弹出
 * 窗（headless / 后台任务 / 子会话 / 取不到 ACP agent）。混进 continue 会把「没人可问」算成用户选择；
 * 混进 suspected 会让弹窗次数和停止率把没弹过窗的命中算进分母。
 *
 * `similarity` 在这些事件上是 jev「是循环」概率，不是代码相似度。
 *
 * 与 `user_task_failed_credit_refund` 的关系：这几个事件只做观测；真正的退费仍然只由
 * `reportUserTaskFailedCreditRefund` 触发，两条链路各自独立，避免观测口径变化影响计费。
 *
 * 与退费累加器不同，这里刻意不做任何 `abortSignal` / `userInitiatedAbort` 过滤：
 * `loop_detected` 恰好发生在用户主动停止之后，如果套用退费那套跳过规则就永远上报不出去。
 */
export declare function reportToolCallLoopEvent(kind: ToolCallLoopEventKind, session: Session, evidence: ToolCallLoopEvidence, eventService: EventService | undefined, logger: Logger): Promise<void>;
/**
 * 循环闸门结果计数。维度只有结果、触发类型和工具名，概率仍走产品埋点的 similarity。
 *
 * `result="suspected"` 是弹窗次数，不是规则命中。规则命中把 suspected、auto_continue、
 * jev_dismissed 相加；continue / detected 是同一次弹窗的后续结果，不能再加进命中。
 */
export declare const TOOL_CALL_LOOP_COUNTER = "agent.tool_call_loop";
/**
 * 与产品埋点同一批结果再打一份伽利略计数。
 * 弹窗次数看 result=suspected，停止率 = detected / suspected，
 * jev 放行率 = jev_dismissed / (suspected + auto_continue + jev_dismissed)。
 * 未装配或上报失败时静默跳过，不影响 `/v2/report`。
 */
export declare function reportToolCallLoopMetric(galileo: {
    addCounter(metric: string, count: number, dimensions?: Record<string, string>): void;
} | undefined, kind: ToolCallLoopEventKind, evidence: ToolCallLoopEvidence): void;
