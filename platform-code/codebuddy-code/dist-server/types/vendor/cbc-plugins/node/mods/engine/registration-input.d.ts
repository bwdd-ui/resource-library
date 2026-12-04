import type { Checked } from './call-checks';
/** UI pane registration carries only declared options, with its title rendered as text. */
export declare function paneInput(input: unknown): Record<string, unknown>;
/** Closing a pane names it; the origin is the engine's to set. */
export declare function closeInput(input: unknown): Record<string, unknown>;
/**
 * A view request is either empty or names one agent. Anything else (a class instance such as a `Date`, extra
 * fields, an agent id that is not a string) makes it an unusable request, which the host check refuses.
 */
export declare function viewInput(input: unknown): Record<string, unknown>;
/** A copy carries its text and the surface it names; a surface left out or `undefined` is not carried. */
export declare function copyInput(input: unknown): Record<string, unknown>;
/**
 * Checked input for registrations, pane calls, notifications, image updates, transcript reads and MCP calls,
 * or undefined for another call. Registrations and transcript selectors have plugin-side checks; the host checks
 * the packed input before any hook sees it, and a problem reads `${event}: ${problem} (host check)` after the
 * calling plugin's name. What the hooks pass down is checked again beneath them (`HooksRegistry`).
 */
export declare function registrationInput(event: string, input: unknown, rest?: readonly unknown[], plugin?: string): Checked<Record<string, unknown>> | undefined;
//# sourceMappingURL=registration-input.d.ts.map