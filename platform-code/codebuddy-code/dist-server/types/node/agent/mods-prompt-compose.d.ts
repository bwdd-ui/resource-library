import { lastComposedSections } from './mods-prompt-section-cache';
export { lastComposedSections };
export interface PromptComposeFacts {
    readonly model: string;
    /** Resolve request-time model facts only when a compose hook listens. */
    readonly resolveModel?: () => Promise<string>;
    readonly tools: readonly string[];
    readonly surfaces: readonly string[];
    readonly outputStyle: {
        readonly name: string;
        readonly isKeepingCodingInstructions: boolean;
    } | null;
    /** Whose hooks answer: the session. Answers are cached per owner. */
    readonly owner?: object;
    /** An in-process teammate: its prompt is built with the team's instructions on top. */
    readonly isTeammate?: boolean;
    /** The caller passed the SDK's { type: 'preset' } system prompt. */
    readonly isSdkPreset?: boolean;
    /** The render is for /context: measured, never sent. */
    readonly isAnalysis?: boolean;
}
/** Facts presented to prompt composition hooks by both the renderer and a plugin call. */
export declare function promptComposeInput(facts: PromptComposeFacts): {
    model: string;
    promptModel: string;
    surfaces: string[];
    tools: string[];
    outputStyle: {
        readonly name: string;
        readonly isKeepingCodingInstructions: boolean;
    } | null;
    traits: string[];
};
interface Section {
    id: string;
    text: string;
    scope: 'shared' | 'session';
}
/** Cut a rendered prompt at its known headings; one system section where it has none. */
export declare function splitSystemPrompt(own: string): Section[];
export declare function composeThroughMods(own: string, facts: PromptComposeFacts): Promise<string>;
