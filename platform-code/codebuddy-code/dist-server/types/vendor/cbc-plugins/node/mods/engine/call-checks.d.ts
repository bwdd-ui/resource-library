/** Official: the most characters a value `$.store.set` / `$.state.set` keeps. */
export declare const JSON_VALUE_CHARS_MAX = 4194304;
/** Official `ClockWait`: a finite number of milliseconds, never below 0. */
export declare const isMilliseconds: (ms: unknown) => ms is number;
/** A problem (the text after `${plugin}: `), or the value as it crosses: JSON data, as JSON carries it. */
export type Checked<T> = {
    readonly problem: string;
} | {
    readonly value: T;
};
/**
 * The official text of `JSON.stringify`'s own refusal (a BigInt, a cycle), or `undefined` when the error is not
 * one of them (the value's own code threw: a `toJSON`, a getter). Each caller words that case itself.
 */
export declare function stringifyRefusalOf(error: unknown): string | undefined;
/**
 * Official `$.store.set` / `$.state.set` value: JSON data under the size cap, crossing as its JSON copy
 * (a `Date` arrives as its string, an `undefined` property is gone).
 */
export declare function jsonDataOf(value: unknown, call: string): Checked<unknown>;
/** Official `$.store.<op>` key: a non-empty string. */
export declare function storeKeyProblem(key: unknown, op: string): string | undefined;
/** Official `$.state.<op>` reference: `{ plugin, key }` as strings, and `id` (a string) for a family's member. */
export declare function stateReferenceProblem(ref: unknown, op: string): string | undefined;
/** Event calls (`EVENT_CALL_TABLE`) checked on the plugin's side, by event: the argument is the call's input. */
export declare const EVENT_CALL_CHECKS: Readonly<Record<string, (input: unknown) => string | undefined>>;
/** Ops (`OP_TABLE`) checked on the plugin's side, by event: the arguments are the method's. */
export declare const OP_CALL_CHECKS: Readonly<Record<string, (args: readonly unknown[]) => string | undefined>>;
/**
 * Official host check of the calls that wait on the turn (`command.run`, `prompt.submit`, `session.compact`)
 * when they are made in a hook whose dispatch holds the turn (`held`): the call would wait on that hook.
 * The text after `${plugin}: ${event}: `; the call rejects with it and ` (host check)`.
 */
export declare function turnGuardProblem(event: string, held: string | undefined): string | undefined;
/** A `session.append` hook refuses in place of `next`, or hands up the row as stored: it cannot put another row in the answer. */
export declare function sessionAppendAnswerProblem(answer: Readonly<Record<string, unknown>>, input: Readonly<Record<string, unknown>>, below: ReadonlyArray<Readonly<Record<string, unknown>>>): string | undefined;
export declare function contextProblem(context: unknown): string | undefined;
/**
 * What is wrong with a `next()` argument that is no event object (nothing, a text, a list), as the whole refusal
 * after `${plugin}: `. Official: checked first, for a hook of any tier (the engine's own included), on every site.
 */
export declare function eventArgumentProblem(passed: unknown): string | undefined;
/** Whole offsets in prompt text and scroll rows start at zero. */
export declare const isWholeOffset: (value: unknown) => value is number;
/** The descriptions shown in the command and configuration lists, in each site's check order. */
export declare function descriptionProblem(kind: 'command' | 'config', value: Record<string, unknown>): string | undefined;
/** A compaction reads transcript rows, rather than the append site's block messages. */
export declare function compactMessagesProblem(messages: unknown): string | undefined;
/** Decorations carry UTF-16 offsets and paint values; they never edit the draft. */
export declare function promptDecorationsProblem(value: unknown): string | undefined;
/**
 * The argument of a hook's `next(e)` as the site carries it on: the keys a rewrite left out that the site keeps come
 * back from `received`, and those that always come from `received` are taken from it. Unchanged when nothing does.
 */
export declare function restoreNextArgument<T>(event: string, passed: T, received: unknown): T;
/** What is wrong with the (restored) argument of a hook's `next(e)` at the site of `event`, in the official words. */
export declare function nextArgumentShapeProblem(event: string, passed: unknown, received: unknown): string | undefined;
//# sourceMappingURL=call-checks.d.ts.map