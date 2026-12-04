/**
 * settle 循环：每 `SETTLE_POLL_MS` 轮询所有开着的 seat，
 * 当 epoch 之和不再变化，且（有 seat 的测试 hook 正在 holding，或距最后一次变化已过 `SETTLE_STALL_MS`）
 * 时停；之后刷新所有挂载（`refresh`）。
 *
 * 1. 等每个 seat 的加载结束（有 `ready()` 的），再等一个宏任务；
 * 2. `acting > 0` 时循环：第一次采样总算「动过」；epoch 没动且（有 holding 或停滞满 500 ms）就停，否则睡 2 ms 再采；
 *    只要 epoch 还在动就没有总上限，500 ms 从**最后一次变化**算起；
 * 3. 再等一次加载 + 宏任务，刷新每个 seat 的挂载，最后再等一次。
 * 停滞从不让它拒绝：它只是不再等。
 */
import type { WorkInFlight } from './seat-registry';
export declare const SETTLE_POLL_MS = 2;
export declare const SETTLE_STALL_MS = 500;
export interface SettleableSeat {
    workInFlight(): WorkInFlight;
    holding(): number;
    /** 刷新本 seat 的挂载（ui）。 */
    refresh(): Promise<void>;
}
export declare function settleSeats(seats: () => Iterable<SettleableSeat>, now: () => number): Promise<void>;
//# sourceMappingURL=settle.d.ts.map