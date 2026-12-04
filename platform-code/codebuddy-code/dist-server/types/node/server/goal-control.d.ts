import { type GoalControlRequest, type GoalControlResult as GoalControlResponse } from '../acp/acp-goal-control';
import type { GoalControlAction, GoalControlResult, GoalSnapshot, QueryOptions, ReadSessionOptions } from './types';
export type { GoalControlRequest, GoalControlResponse };
/**
 * Pause or clear a session's goal right now, outside the session's run queue.
 *
 * A running goal turn must stop immediately: queuing the action behind it would only take effect
 * at the turn boundary, which looks like a button that does nothing. The goal service unregisters
 * the Stop hook first (so no late evaluation can continue the work), then the run is interrupted
 * through the same verb a host Stop uses, so the turn's ticket settles as aborted.
 *
 * A session this process does not hold has no run to interrupt; the caller sends `/goal pause|clear`
 * as a query instead (`applied: false`), which activates the session and records the change.
 */
export declare function controlGoal(sessionId: string, action: GoalControlAction): Promise<GoalControlResult>;
/**
 * The session's goal as a host should show it, without starting or resuming an Agent runtime.
 *
 * A goal recorded as active but not running in this process (it was left by a process that is gone) is
 * paused: nothing drives it, and it never resumes by itself.
 */
export declare function readGoal(sessionId: string, options?: ReadSessionOptions): Promise<GoalSnapshot | null>;
/**
 * `/goal` 结构化控制的进程内宿主入口（#97819）。
 *
 * ACP 宿主经 `_codebuddy.ai/goalControl` 控制目标；进程内宿主（Harness）没有 ACP 连接，
 * 由它的 `_codebuddy.ai/session/goalControl` 方法调到这里，载荷与回包与 ACP 扩展方法同形。归属由宿主的
 * 会话准入保证，所以直接走归属确认之后的控制本体 `applyGoalControl`。
 *
 * 不排进会话的回合队列：暂停 / 改目标必须能打断正在跑的回合。会话不驻留时（冷启动、
 * 空闲回收之后）先按宿主的运行选项激活，并绑上续跑通道——目标的 kick-off 作为一轮
 * 自起回合派发。
 */
export declare function goalControl(sessionId: string, request: GoalControlRequest, options?: QueryOptions): Promise<GoalControlResponse>;
