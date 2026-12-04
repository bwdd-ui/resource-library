/**
 * 按声明顺序逐个跑 case。
 *
 * 一个 case 只报一个失败，取最先出现的那个：开 seat 或 body（含超时）的抛出排第一；`close()` 的抛出只在
 * 前面什么都没抛时才用；都没抛时看 seat 自己的结论 `failed`（测试 hook 里的第一个 AssertionError，或宿主判的
 * 形状失败）。`told` 只跟着失败文本出现（`./failure.ts`）。
 */
import { type PluginTestResult } from '../protocol';
import type { KitCase, KitCollection, KitInstalled, OpenSeat } from './contracts';
/** 全部 case 依次跑完才返回；每个 case 的 `ms` 从开 seat 前量到关 seat 后。 */
export declare function runCases(installed: KitInstalled, collection: KitCollection, openSeat: OpenSeat): Promise<PluginTestResult[]>;
/**
 * 一个 case：开 seat、限时跑 body、无论如何都关 seat，再拼出失败文本。
 * 三段写在同一个 async 函数里：body 结束到 `close()` 之间不多让出微任务，测试没等完的调用推进到哪一步与此相关。
 * body 的抛出当场读成文本（之后 close 改不了它）；已经有失败时，close 的抛出直接丢掉，不去读它。
 */
export declare function runCase(installed: KitInstalled, one: KitCase, fileTier: KitCollection['tier'], openSeat: OpenSeat): Promise<PluginTestResult>;
/**
 * 给 body 设时限：真实 `setTimeout`（延时封顶 `DELAY_MAX_MS`）先到就以 `timed out after ${timeoutMs} ms` 拒绝；
 * body 按时兑现、但按 `now()` 算已超过 `timeoutMs` 的，同样拒绝。body 总在下一个微任务里才开始，不会被打断。
 */
export declare function timed(body: () => unknown, timeoutMs: number, now: () => number): Promise<unknown>;
//# sourceMappingURL=run.d.ts.map