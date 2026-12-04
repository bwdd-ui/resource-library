import type { LanguageModel } from '@genie/product';
/**
 * The model side reviewers prefer: the newest enabled DeepSeek Flash among
 * `models`, ties going to the lexically first id; `undefined` when there is none.
 */
export declare function selectDeepSeekFlashModel(models: readonly LanguageModel[]): LanguageModel | undefined;
//# sourceMappingURL=reviewer-model.d.ts.map