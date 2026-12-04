/** The cache key: a section's id with the text core computed for it. */
export declare const sectionKey: (name: string, text: string) => string;
export declare function cachedSectionAnswer(key: string, owner?: object): string | null | undefined;
export declare function rememberSectionAnswer(key: string, answer: string | null, owner?: object): void;
/** Session meta: the caller passed the SDK's { type: 'preset' } system prompt (the sdk-preset trait). */
export declare const META_SDK_SYSTEM_PROMPT_PRESET = "sdkSystemPromptPreset";
interface ComposedSection {
    id: string;
    text: string;
    scope: 'shared' | 'session';
}
/** What a plugin's own $.prompt.compose() reads: the sections of the last system prompt rendered. */
export declare function lastComposedSections(): readonly ComposedSection[];
export declare function setLastComposedSections(sections: readonly ComposedSection[]): void;
/** $.ui.invalidate("prompt.section"): every section is asked again at the next render. */
export declare function invalidatePromptSections(): void;
export {};
