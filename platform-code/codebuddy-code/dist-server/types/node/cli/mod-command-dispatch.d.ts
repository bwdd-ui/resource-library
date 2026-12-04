/**
 * Route a user-typed `/xxx` slash command to the `--plugin-dir` mods runtime.
 *
 * Any mod that registered `on('command.run', { command: 'xxx' }, …)` never
 * enters `CommandManager`; its hook lives on the mods runtime. Callers
 * (acp-view for TUI/Web UI, SlashCommandTool for model-invoked) delegate
 * here so the routing is defined in exactly one place.
 *
 * The result distinguishes an answer from a command that reached the bottom.
 * Answers carry visible text and hidden model context; fallthrough carries the
 * command text with the arguments that reached the bottom of the hook chain.
 *
 * ## Why runtime is passed in (not looked up here)
 *
 * Looking up `mods-bootstrap.currentModsRuntime()` here would
 * pull the CLI startup path into the test module graph. Making the
 * runtime an argument keeps this helper pure — the caller injects the
 * runtime it already holds, and specs can substitute a mock.
 */
import type { AgentInputItem } from '../../vendor/cbc-shared/node/index.js';
export type ModCommandDispatchResult = {
    readonly handled: true;
    readonly text: string;
    readonly context: readonly string[];
} | {
    readonly handled: false;
    readonly text: string;
};
/** Hidden user rows remain available to the model after a command's visible output. */
export declare function modCommandContextMessages(context: readonly string[]): AgentInputItem[];
/** Rewrite visible command text while preserving reminder blocks and the client's query envelope. */
export declare function rewriteModCommandText(text: string, command: string, replacement: string): string;
export interface ModCommandDispatchInput {
    /** The raw user text (with leading `/`). */
    readonly text: string;
    /** The mods runtime's dispatch entry (`ModsRuntime.dispatch`). */
    readonly dispatch: (event: string, input: Record<string, unknown>, options: {
        readonly coreResult: (input: Record<string, unknown>) => Record<string, unknown>;
    }) => Promise<Record<string, unknown>>;
    /** Host registry tombstone check. Receives the name without a leading slash. */
    readonly isCommandUnregistered?: (name: string) => boolean;
    /** The plugin that owns a registered command, whose bottom answer ends the turn. */
    readonly registeredPlugin?: string;
    /** Presentation hint passed to the mod. See {@link DEFAULT_PRESENTATION}. */
    readonly presentation?: {
        readonly isFullscreen?: boolean;
        readonly columns?: number;
        readonly rows?: number;
    };
    /** Optional logger for dispatch failures (fire-and-forget). */
    readonly onError?: (message: string) => void;
    /** Official `PromptOrigin` of the command; the composer when absent. */
    readonly origin?: {
        readonly kind: string;
        readonly [k: string]: unknown;
    };
}
/**
 * Reasonable presentation defaults for a slash-command dispatched from a
 * non-fullscreen surface (Web UI, model-invoked). Mods that check
 * `e.presentation.isFullscreen` (`diff` uses this) pick their inline or
 * dialog branch rather than the docked pane branch.
 */
export declare const DEFAULT_PRESENTATION: Readonly<{
    isFullscreen: false;
    columns: 120;
    rows: 40;
}>;
/** Dispatch a slash command, preserving the answer's context or the bottom's rewritten arguments. */
export declare function dispatchModCommand(input: ModCommandDispatchInput): Promise<ModCommandDispatchResult | undefined>;
