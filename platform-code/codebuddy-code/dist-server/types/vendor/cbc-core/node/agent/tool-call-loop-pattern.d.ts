/**
 * 工具调用循环的模式识别，与 DI / session / 埋点完全解耦，便于单测穷举边界。
 *
 * 这里只负责「看一串工具名，判断是否构成循环」，不关心弹窗、退费和宿主门控。
 */
import type { ToolCallLoopTriggerType } from '@genie/telemetry/lib/common/event/types/craft';
export interface ToolCallLoopThresholds {
    /** 同一工具连续调用达到该次数即判定为循环。Bash / Write 走单独阈值。 */
    consecutiveThreshold: number;
    /**
     * Bash 与 Write 连续调用的单独阈值。长任务里模型会连续跑很多条命令、
     * 或连续落很多个文件，只看工具名时 40 次容易把正常推进误判成循环。
     */
    bashConsecutiveThreshold: number;
    /** AAB 块需要连续重复的轮数。 */
    aabSequenceRepeats: number;
    /** AB 块需要连续重复的轮数。 */
    abSequenceRepeats: number;
}
export interface ToolCallLoopHit {
    triggerType: ToolCallLoopTriggerType;
    /** 触发时命中的次数：连续同工具为调用次数，重复序列为重复轮数。 */
    occurrences: number;
    /** 周期长度：连续同工具为 1，AB 为 2，AAB 为 3。 */
    patternLength: number;
}
/** 与 `ToolNames.BASH` / `ToolNames.WRITE` 对齐。模式识别层不依赖 agent-protocol，避免把工具名枚举拉进来。 */
export declare const BASH_LOOP_TOOL_NAME = "Bash";
export declare const WRITE_LOOP_TOOL_NAME = "Write";
/** 与 `ToolNames.REPL` 对齐。PTC 下模型面只有这一个工具。 */
export declare const REPL_LOOP_TOOL_NAME = "REPL";
export declare const DEFAULT_TOOL_CALL_LOOP_THRESHOLDS: ToolCallLoopThresholds;
/** AAB 块的长度。 */
export declare const AAB_PERIOD = 3;
/**
 * 送给二次判定的最近调用条数。
 * 与默认 AAB 窗口（3 × 10）对齐；只保留窗口，避免把整段请求历史塞进判断请求。
 */
export declare const TOOL_CALL_LOOP_RECENT_CALL_LIMIT = 30;
/** 一次已执行前的调用摘要。计数用签名哈希，原文只留截断预览给二次判定。 */
export interface ToolCallLoopRecentCall {
    toolName: string;
    /** 截断后的参数文本。没有参数或只有空白时省略。 */
    argsPreview?: string;
}
/**
 * 单次请求内的工具调用轨迹。
 *
 * `consecutiveCount` 与 `history` 是两套独立口径：前者服务「连续同工具」规则，
 * 后者服务「AB / AAB 重复」规则，二者独立计数。
 */
export declare class ToolCallLoopTracker {
    private readonly thresholds;
    /** 普通工具是工具名；REPL 这类工具是「工具名 + 参数摘要」。 */
    private consecutiveKey;
    private consecutiveCount;
    private history;
    private recentCalls;
    constructor(thresholds: ToolCallLoopThresholds);
    /**
     * 记录一次即将执行的工具调用，返回本次是否命中循环。
     *
     * `signature` 是完整参数文本。只有 REPL 用它参与计数（工具名 + 参数哈希），
     * 普通工具忽略内容、只按工具名累计。最近调用另存一份截断预览，给二次判定看。
     *
     * 命中优先级：连续同工具 → AAB 重复 → AB 重复。
     */
    record(toolName: string, signature?: string): ToolCallLoopHit | undefined;
    /**
     * 用户选择继续执行后清零，让同一请求可以在下一轮阈值时再次提醒，
     * 而不是刚点完继续就被同一段历史立刻二次拦住。
     */
    reset(): void;
    /** 最近调用的副本。调用方可以留着慢慢送给模型，后续 record 不会改到这份快照。 */
    getRecentCalls(): ToolCallLoopRecentCall[];
    private rememberRecentCall;
}
/** 判断尾部是否为严格的 [X, X, Y]（X ≠ Y）连续重复 repeats 轮。 */
export declare function matchesRepeatedAabSequence(history: readonly string[], repeats: number): boolean;
/**
 * 读取阈值配置。环境变量只用于 QA 快速复现，生产不设置即走默认值。
 * AB 和 AAB 的周期由形状定义，不开放配置。
 * `CBC_LOOP_GUARD_SEQUENCE_REPEATS` 同时覆盖两种序列的重复轮数。
 *
 * `CBC_LOOP_GUARD_CONSECUTIVE_THRESHOLD` 只覆盖非 Bash / Write 工具。Bash 与 Write
 * 共用 `CBC_LOOP_GUARD_BASH_CONSECUTIVE_THRESHOLD`，避免 QA 把通用阈值压低时
 * 把长任务放宽一并关掉。
 */
export declare function resolveToolCallLoopThresholds(env?: NodeJS.ProcessEnv): ToolCallLoopThresholds;
//# sourceMappingURL=tool-call-loop-pattern.d.ts.map