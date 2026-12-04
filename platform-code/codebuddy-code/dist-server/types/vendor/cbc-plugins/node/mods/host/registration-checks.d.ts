/**
 * The host's own check of a registration or pane call: the text after `${plugin}: ${event}: `, which the refusal
 * ends with ` (host check)`. It runs on the packed input of the plugin's `$` call before any hook, and again on what
 * the hooks pass down to an implementation.
 */
export declare function registrationHostProblem(event: string, input: unknown): string | undefined;
//# sourceMappingURL=registration-checks.d.ts.map