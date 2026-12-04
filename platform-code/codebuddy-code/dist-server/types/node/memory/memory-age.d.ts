/**
 * Memory Age Utilities
 *
 * 计算记忆距今多久，并生成陈旧提醒。
 *
 * 给模型看"N days ago"而不是时间戳：模型据此判断记忆是否可能过时，比自己做日期运算可靠。
 */
/**
 * 计算自修改时间以来经过的整天数（向下取整，未来时间归零）
 */
export declare function elapsedMemoryDays(mtimeMs: number): number;
/**
 * 人类可读的记忆年龄字符串
 */
export declare function formatMemoryAgeLabel(mtimeMs: number): string;
/**
 * 陈旧记忆的提醒文本
 *
 * 对于 ≤1 天的记忆（今天或昨天）返回空字符串，≥2 天则返回提醒文本。
 *
 * 记忆里的代码描述和"文件:行号"引用会随代码演进失效，带着具体位置反而显得可信，
 * 所以在把它当事实说出之前提醒模型先核对当前代码。
 */
export declare function buildStaleMemoryNotice(mtimeMs: number): string;
/**
 * 带 system-reminder 标签的陈旧提醒（≤1 天返回空字符串）
 */
export declare function wrapStaleMemoryReminder(mtimeMs: number): string;
