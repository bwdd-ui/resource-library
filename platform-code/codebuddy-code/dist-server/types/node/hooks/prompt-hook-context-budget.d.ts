/**
 * Stop / SubagentStop 评估请求的容量判断。
 *
 * prompt_hook 辅助用途被 checkAutoCompact 排除共享会话压缩，lite 评估模型又与主会话模型
 * 解耦，因此需要判断完整历史能否放进 lite 窗口；放不下时由调用方切换到主模型。
 * 主模型无需再判断：主会话每次请求前都按主模型窗口检查压缩，Stop 时的历史必然放得下，
 * 而这里的保守估算会误判。
 */
import type { OriginalAgentInputItem } from '../../vendor/cbc-shared/node/index.js';
export declare function estimateInputItemTokens(item: OriginalAgentInputItem): number;
type BudgetSource = 'declared' | 'default';
export interface EvaluatorBudgetInput {
    modelId: string;
    maxInputTokens?: number;
    maxOutputTokens?: number;
    /** 评估器 instructions 的文本（非字符串时传 undefined 走兜底）。 */
    systemInstructions?: string;
    /** 评估提示词文本。 */
    userMessage: string;
}
export interface EvaluatorBudgetResolution {
    /** 留给历史的 token 预算；0 表示连评估提示词都放不下。 */
    budget: number;
    /** 预算来源：declared=评估模型声明的 maxInputTokens；default=容量不可得时的保守默认窗口。 */
    source: BudgetSource;
    /** 实际采用的输入窗口。 */
    window: number;
}
/** 容量不可得时按 {@link DEFAULT_EVALUATOR_INPUT_BUDGET} 兜底，返回留给历史的预算与来源。 */
export declare function resolveEvaluatorHistoryBudget(input: EvaluatorBudgetInput): EvaluatorBudgetResolution;
export interface EvaluatorFitResult {
    /** 完整 history 加评估提示词能否放进该模型窗口。 */
    fits: boolean;
    /** 规范化日志摘要（含评估模型 id、预算来源与 token 统计）。 */
    summary: string;
}
export declare function checkEvaluatorHistoryFits(history: readonly OriginalAgentInputItem[], input: EvaluatorBudgetInput): EvaluatorFitResult;
export {};
