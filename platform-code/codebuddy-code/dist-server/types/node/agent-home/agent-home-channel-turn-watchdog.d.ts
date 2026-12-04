/**
 * 房间轮次看门狗：当前发言人的**进程没了**就跳过它，别让整轮静默停摆。
 *
 * 判据为什么是「进程死没死」而不是短超时：
 * 实测一次成员 turn 正常要 3–4.5 分钟（它真的在干活），任何小超时都会误伤。
 * 进程消失或这一棒超过绝对上限时，先重启并再投一次当前发言人；已经重启过仍不回应，
 * 就跳过这一个人并交给下一位。没有下一位，或轮次/条数预算已经用尽，才收场。
 * 上限按当前这一棒计，不按整轮起点，避免刚交到的人被上一棒的耗时误杀。
 *
 * 这一层只做决策（纯函数，好测）；读写目录与叫人都由调用方（wake broker）做。
 */
import type { AgentHomeChannel } from './agent-home-directory';
/** 刚叫醒的 15s 内不判死：进程可能正在起（实测注入约 2.5s）。 */
export interface RoomTurnSweepDecision {
    /** hold = 不动；skip = 跳过当前发言人；end = 收场；nudge = 催一次；restart = 先把当前发言人拉起来。 */
    kind: 'hold' | 'skip' | 'end' | 'nudge' | 'restart';
    /** skip 时：更新后的轮次状态与新发言人。 */
    turn?: AgentHomeChannel['roomTurn'];
    nextSpeakerId?: string;
    reason?: 'speaker-gone' | 'speaker-muted' | 'too-long' | 'speaker-silent';
}
/**
 * 对单个频道做一次判定。
 *
 * @param speakerAlive 当前发言人是否还活着。默认 Agent（主会话）没有 job，
 *                     调用方应直接返回 true（判不了就当活着，别误伤）。
 */
export declare function decideRoomTurnSweep(input: {
    channel: AgentHomeChannel;
    speakerAlive: boolean;
    /** A newly muted cursor must be skipped immediately, even if its process is alive. */
    speakerMuted?: boolean;
    now: number;
}): RoomTurnSweepDecision;
/** 催办正文：还活着但太久没回，再点它一次（对齐上游"收到必须回"）。 */
export declare function roomTurnNudgeWakeText(name: string): string;
/** 超时或进程消失后的重启提示：先把当前发言人拉起来，而不是跳过。 */
export declare function roomTurnRestartWakeText(name: string): string;
/** 看门狗叫下一位时用的正文（真正的上下文由房间历史给出）。 */
export declare function roomTurnWatchdogWakeText(nextSpeakerName: string): string;
