/**
 * 「the engine reported」收集（CC 的 told）：seat 存续期间引擎报给 plugin 的
 * hook 失败 / 拒绝。隐藏的 tool.call 核心 mod 不计入。
 */
import type { HookRuntimeFailure } from '../../engine/hooks-registry';
/** CC 的跳过原因：`${plugin}: ${what}`（文本已带同一前缀时不重复）。 */
export declare function skipReasonOf(failure: HookRuntimeFailure): string;
export declare class ToldCollector {
    private readonly collected;
    /** `registry.onHookFailure` 的出口。 */
    report(failure: HookRuntimeFailure): void;
    /** 引擎的 warning 行（`session.append` 的还原说明、userConfig 提示等），原样记下。 */
    note(line: string): void;
    /** 已收集的行（未缩进，按发生顺序）。 */
    lines(): readonly string[];
}
/** `''`，或 `the engine reported:\n` + 每行缩进两格（行间 `\n`）。 */
export declare function toldTextOf(lines: readonly string[]): string;
//# sourceMappingURL=told.d.ts.map