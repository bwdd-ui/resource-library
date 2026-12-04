/**
 * What a rejected `$` call throws in a mod. Official shape:
 * `name === 'HooksError'`, message `<plugin>: <what failed>`.
 */
export declare class HooksError extends Error {
    readonly name = "HooksError";
}
/** A host-operation answer that could not leave its hook's realm. */
export declare class HookResultCloneError extends HooksError {
    constructor(message: string);
}
/** Recognises the engine's own refusal without inspecting a guest object's prototype. */
export declare function isHookResultCloneError(error: unknown): error is HookResultCloneError;
/** A `HooksError` the `$` boundary rethrows as it is (see `WORDED_IN_FULL`). */
export declare function wholeHooksError(text: string): HooksError;
/** `<plugin>: <text>`, without doubling a prefix the text already carries. */
export declare function hooksError(plugin: string, text: string): HooksError;
/**
 * Normalizes whatever a `$` call threw for the mod: a `HooksError` prefixed with the calling plugin
 * (official messages read `<plugin>: <what failed>`), keeping the original as `cause` so a host
 * error's stack is not lost. A refusal worded in full (`wholeHooksError`, a `HookResultCloneError`)
 * passes as it is.
 */
export declare function asHooksError(plugin: string, error: unknown): HooksError;
//# sourceMappingURL=hooks-error.d.ts.map