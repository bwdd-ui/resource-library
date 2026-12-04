import type { AgentInputItem } from '../../../cbc-shared/node/index.js';
/**
 * 工具调用与结果的配对（issue #172950）。
 *
 * 配对按位置进行，不按全局 ID：模型可以在后续回复里复用已经出现过的 call ID，
 * 两次调用是两个独立实例，各自的结果只能回应各自的调用。全局按 ID 查找会把
 * 第二次的结果配给第一次调用，或把第一次调用当成重复删掉、留下孤儿结果。
 *
 * 规则：
 * - 结果只匹配它**之前**、同 ID、尚未收到结果的调用，取最早的那一个；
 * - 同一组（连续的调用）里同 ID 的调用按出现顺序依次接收结果，不做去重；
 * - 后续的组复用某个 ID 时，前面组里同 ID 且仍未收到结果的调用不再接收结果，
 *   之后出现的结果属于新调用；
 * - 匹配不到调用的结果、超出调用数量的重复结果，都不进入配对。
 *
 * 分组与 `HistoryUtils.fillFunctionCallResultHistory` 的排序一致：任何非调用项都会结束当前组，
 * 但带 `providerData.discard` 的 message 不进入模型输入，不构成组边界。
 */
export interface ToolCallPairing {
    /** 调用项下标 → 与之配对的结果项下标。 */
    readonly resultIndexByCallIndex: ReadonlyMap<number, number>;
    /** 已与某个调用配对的结果项下标。 */
    readonly pairedResultIndexes: ReadonlySet<number>;
}
export declare function toolCallIdOf(item: AgentInputItem): string | undefined;
export declare function isToolCallResultItem(item: AgentInputItem): boolean;
export declare function isDiscardedMessageItem(item: AgentInputItem): boolean;
export declare function pairToolCallResults(items: readonly AgentInputItem[]): ToolCallPairing;
//# sourceMappingURL=tool-call-pairing.d.ts.map