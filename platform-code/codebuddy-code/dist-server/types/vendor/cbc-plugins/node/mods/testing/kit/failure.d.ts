/**
 * 失败文本的版式与提示。
 *
 * ```
 * <消息：第一条 /^\s+at / 行之前的所有行>
 *
 * <提示，每条一段>
 *
 * <notes：hook 失败时是 `in the test's ${event} hook`（有 told 再空一行接上），否则就是 told；为空不写>
 *
 * <栈帧>
 * ```
 *
 * 栈帧是 V8 的，这里改成 CC 在 Bun（JSC）上的写法（`jscFramesOf`）。父进程只留点名插件目录的帧，而这些帧都不点名它，
 * 所以只有直接跑 `--file` 子进程时才看得见。
 */
import type { KitSeatOutcome } from './contracts';
/** 消息 + notes 里命中的提示（`no implementation for X`、`ui.render`、`neither { value } nor { deny }`、`something that is not a result object`）。 */
export declare function hintsOf(text: string): string[];
/**
 * 一个 case 的 `failure`：有抛出用抛出的文本，否则用 seat 记下的 hook 失败；都没有为 `null`。
 * 文本在第一条栈帧行处一分为二，中间依次插入提示与 notes，各段之间空一行。
 */
export declare function failureOf(thrown: string | undefined, outcome: KitSeatOutcome | undefined): string | null;
/**
 * realm 脚本里的帧改写成 JSC 的 `at <名字> ([source:N]:行:列)`，宿主与内建的帧保持不变。
 * - kit 里由非 kit 帧直接调用、名字是匹配器的方法帧，就是匹配器本身（无名函数），写 `<anonymous>`。
 * - CC 的 runner 以严格模式尾调用调 body，JSC 不留那一帧，所以测试文件帧之下没有 kit 的帧：
 *   去掉末尾连续的 kit 帧；整条栈都是 kit 的（kit 自己抛的）就一帧不去。
 * 脚本名与行列这里照 V8 原样；宿主在 `kit.run()` 之后按 JSC 的取号规则重新编号，并把测试文件帧换成 Bun 输出里的行列
 * （`seat/realm-frames.ts`）。kit 帧的行列是我们 kit 产物里的位置，与 CC 的不同（API-ALIGNMENT V24a）。
 */
export declare function jscFramesOf(frames: readonly string[], kitScript: string | null): string[];
//# sourceMappingURL=failure.d.ts.map