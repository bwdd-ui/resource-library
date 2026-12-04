/** `@openai/agents-core` K1 patch 的类型面（不改 node_modules 的 .d.ts），见 `patches/PATCHES.md`。 */
import type { RunConfig, RunState } from '../../../cbc-shared/node/index.js';
/**
 * 每个 `run_again` step 的 `prepareTurn` 之前 await。只能经 `state.addInput()` 暂存输入，不得直接改
 * RunState。抛错只记日志，不中断 run。
 */
export type TurnPreparationHook = (args: {
    state: RunState<unknown, any>;
}) => Promise<void>;
export type PatchedRunConfig = Partial<RunConfig> & {
    codebuddyBeforeTurnPreparation?: TurnPreparationHook;
};
export interface PatchedRunnerConfig {
    readonly codebuddyBeforeTurnPreparation?: TurnPreparationHook;
}
/** patch 未生效时 Runner 会静默丢弃该字段（steer 丢失、空续圈到 maxTurns），因此立即报错。 */
export declare function assertTurnPreparationHookApplied(runner: {
    config: PatchedRunnerConfig;
}): void;
//# sourceMappingURL=agents-core-patch-types.d.ts.map