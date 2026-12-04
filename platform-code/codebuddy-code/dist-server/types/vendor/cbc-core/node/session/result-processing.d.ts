import type { Session } from './session-protocol';
/** RxJS does not await async subscribers. Retain their full bookkeeping lifetime. */
export declare function observeSessionResult(session: Session, handle: (result: Session['resultSubject']['value']) => Promise<void>, onError: (error: unknown) => void): (result: Session['resultSubject']['value']) => void;
/** 仅等待原物理 run 已登记的处理函数本身，不读取取消 boolean 或后继 run。 */
export declare function waitForSessionResultProcessing(session: Session, result: Session['resultSubject']['value']): Promise<void>;
/**
 * session-manager 在开始消费某个流式 result 时同步登记：promise 在它把该 result 流里
 * 已入队的事件全部消费完、对应 history 写入落盘后 settle（永不 reject）。
 *
 * `result.completed` 只表示 SDK run loop 结束，不代表消费方已读完流：SDK 先把模型响应的
 * function_call 入队，再跑审批/needsApproval 并 `_done()`，消费方可能还没读到它。
 * 中断处理（尤其拒绝后 abort 旧 run + 起续跑）必须等这里 settle，否则旧流循环看到 abort
 * 就 break，丢掉尚未消费的 function_call（不发给客户端、不进 history），续跑请求只剩孤立的
 * 拒绝结果。
 */
export declare function trackStreamDrain(result: object, drained: Promise<void>): void;
/** 未经 session-manager 消费的 result（单测 fake / 旧路径）返回 undefined，调用方不等待。 */
export declare function whenStreamDrained(result: unknown): Promise<void> | undefined;
/** Producers must be stopped first. No argument drains all sessions before runtime release. */
export declare function drainSessionResults(session?: Session): Promise<void>;
//# sourceMappingURL=result-processing.d.ts.map