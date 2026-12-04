import { type Session } from '../../vendor/cbc-core/node/index.js';
import type { Mods } from '../../vendor/cbc-plugins/node/index.js';
export interface ModsExecDependencies {
    getSession(): Session;
    /** Whether a person is at a terminal that can answer a question (an ask has someone to go to). */
    isInteractive(): boolean;
    /** Runs a lookup in the owning session's scope and working directory. */
    within<T>(session: Session, run: () => Promise<T>): Promise<T>;
}
type ExecBindings = Required<Pick<Mods.HostBindings, 'callTool' | 'runCommand' | 'toolCheckFacts' | 'settingsLayers'>>;
type SettingsBindings = Required<Pick<Mods.HostBindings, 'settings' | 'settingsLayers'>>;
/** Settings values and layers read the project's settings files, even from a subagent in its own worktree. */
export declare function projectSettingsBindings(read: SettingsBindings, inProject: <T>(run: () => Promise<T>) => Promise<T>): SettingsBindings;
/**
 * The host's answers to `$.tool.call`, `$.command.run`, `tool.check`'s engine-owned facts and `settings.read`'s
 * layers, for the session a Mods owner serves. Hooks have already run when these are asked (the registry's chain
 * is above them); these are the engine's own part.
 */
export declare function createModsExecBindings(deps: ModsExecDependencies): ExecBindings;
/** `within` for a host that scopes by the session alone. */
export declare function withinSession<T>(session: Session, run: () => Promise<T>): Promise<T>;
export {};
