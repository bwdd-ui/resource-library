import { type Session } from '../../vendor/cbc-core/node/index.js';
import type { ContextUsageBreakdown, ContextUsageItem } from '../../vendor/cbc-shared/node/index.js';
import { type UsageUpdateBuilderAgentManager, type UsageUpdateBuilderLogger } from '../acp/usage-update-builder';
import type { SessionEvent } from './types';
/**
 * 结算一轮的上下文 5 类目快照（`codebuddy.ai/usageByCategory`，守恒：
 * sum === contextTokens）。
 *
 * 同一份结果有两种形态：推给宿主的 `usage` 事件（实时上下文环），以及落到
 * history 的 `context-usage` fact（resume / replay 用）。后者不可省：类目需要
 * 渲染后的动态 instructions 与装载中的 tools，而冷会话 replay 不启动执行器，
 * 进程重启后再也算不出来。
 *
 * 每个输入触发的 `usage` 事件保持轻量、不带类目；类目按轮结算，与 ACP
 * publisher 的 prompt_end 快照同口径。测量缺失或计算失败不出快照，宿主保留上一帧。
 */
export interface TurnUsageSnapshot {
    readonly contextTokens: number;
    readonly usageByCategory: ContextUsageBreakdown;
    readonly modelId?: string;
}
export declare function buildTurnUsageSnapshot(session: Session, agentManager: Pick<UsageUpdateBuilderAgentManager, 'getDefault'>, logger?: UsageUpdateBuilderLogger): Promise<TurnUsageSnapshot | undefined>;
/** 实时形态：宿主据此驱动上下文环；不含落库形态的归属信息。 */
export declare function turnUsageSnapshotEvent(session: Session, runId: string, snapshot: TurnUsageSnapshot): SessionEvent;
/** 持久化形态：归属当前对话项，回放按 `contextTokens` 校验后直接挂回终态帧。 */
export declare function turnUsageSnapshotItem(snapshot: TurnUsageSnapshot, parentId: string | undefined, timestamp?: number): ContextUsageItem;
