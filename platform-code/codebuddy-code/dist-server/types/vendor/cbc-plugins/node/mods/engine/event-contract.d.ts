import type { EventInput, EventName, EventResult } from '../types';
/**
 * Snapshot event data, without freezing the host's objects or opaque handles. Depth first with an explicit stack of
 * frames, not recursion: data a hook passes on may be nested as deep as the realm boundary lets through (28000
 * levels), and the copy must not run out of stack below that.
 */
export declare function freezeEvent(input: EventInput): EventInput;
/**
 * A hook answered a result its event cannot read. Official: the hook is skipped with
 * `returned ${problem}`, a skip of kind `shape` (a test hook's fails its test).
 */
export declare class HookResultShapeError extends TypeError {
    readonly name = "HooksError";
}
type Read = Record<string, unknown>;
/** Official: left out after `next`, the notes of the answer beneath ride along. */
export declare function restoreCommandRunResult(answer: EventResult, below: readonly EventResult[]): EventResult;
/** Official: notes written after `next` keep every entry the answer beneath had. */
export declare function commandRunContextProblem(answer: EventResult, below: readonly EventResult[]): string | undefined;
/** A skill file carries bounded JSON frontmatter; malformed data is reported beside an empty object. */
export declare function skillFrontmatterOf(data: unknown): {
    frontmatter: Read;
    frontmatterProblem?: string;
};
/** Validate the result envelope; tool outputs and host capability values stay opaque. */
export declare function validateHookResult(event: EventName, value: unknown, input?: EventInput, below?: readonly EventResult[]): asserts value is EventResult | undefined;
/**
 * A hook's answer as its event's site settles it before checking it. A settle that cannot read the answer
 * skips the hook with `returned a result the site cannot read (...)`.
 */
export declare function settleHookResult(event: EventName, value: unknown): unknown;
/**
 * What is wrong with the argument a hook passes on beneath it (`passed`, against the `received` it
 * got), in the official words; `undefined` when it reads. Official: the engine refuses it with
 * `${plugin}: next() passed an argument with ${problem}`. Only the sites listed here are checked.
 */
export declare function hookArgumentProblem(event: EventName, passed: EventInput, received: EventInput): string | undefined;
interface InstructionFileLike {
    readonly path: string;
    readonly kind: string;
    readonly content: string;
    readonly parent?: string;
    readonly isUnverified?: boolean;
}
/**
 * The `claudeMd` text of a list of instruction files (`''` for none): one `Contents of` entry per file.
 * A file stamped `isUnverified` is quoted (`> `) under the managed-folder note; a `memory` file's content
 * reads as the model reads it, the others' as written. Every entry trims the content.
 */
export declare function renderInstructionFiles(files: readonly InstructionFileLike[]): string;
/** A `prompt.context` the site restored, and whether a hook changed the `claudeMd` text and its files in one step. */
export interface RestoredPromptContext {
    readonly value: Record<string, unknown>;
    readonly conflicted: boolean;
}
/** Official words the engine logs when a hook changed the `claudeMd` text and the instruction files in one step. */
export declare const PROMPT_CONTEXT_CONFLICT_LINE: string;
/**
 * Official `prompt.context` result restore, on a hook's answer: against the latest answer from beneath
 * (`below`, every one in order; the input when nothing answered), whose marks add to the input's. The files
 * the input and every answer from beneath gave, verified, are the engine's own.
 */
export declare function restorePromptContextResult(answer: EventResult, received: EventInput, below: readonly EventResult[]): {
    readonly result: EventResult;
    readonly conflicted: boolean;
};
/**
 * The argument a hook passes to its own `next()` as the site restores it against what the hook `received`,
 * before checking it: `turn.complete` keeps the `agentId` a hook leaves out, `prompt.context` is restored
 * like an answer (the files the hook received, verified, are the engine's own). `onConflict` hears a
 * `prompt.context` argument that changed the `claudeMd` text and its files in one step.
 */
export declare function restoreHookArgument(event: EventName, passed: EventInput, received: EventInput, onConflict?: () => void): EventInput;
/**
 * What is wrong with the argument a hook passes to its own `next()`, restored (`restoreHookArgument`), in the
 * official words (the engine refuses that `next()` with `${plugin}: next() passed an argument with ${problem}`,
 * and the hook is skipped).
 */
export declare function nextArgumentProblem(event: EventName, passed: EventInput, received: EventInput): string | undefined;
/** Official: a person's ask is marked with this asker until the engine names the hook's plugin. */
export declare const PERSON_ASKER = "";
/**
 * Official `tool.check` settle: `decider` is read and dropped; `decider: 'person'` marks the
 * answer a person's (`plugin: PERSON_ASKER`), which the engine then pins to the answering plugin.
 */
export declare function settleToolCheck(answer: EventResult): EventResult;
export {};
//# sourceMappingURL=event-contract.d.ts.map