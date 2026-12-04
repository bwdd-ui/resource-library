import type { Command } from '@genie/product';
/**
 * Built-in commands an embedded Host can run that the Agent's product configuration does not list.
 *
 * A session's command catalog is the agent's configured command list plus custom / MCP commands, so a
 * built-in command that has a local executor (`/goal`) never appears unless it is added here.
 * Same-name commands already in the list (a user's override, a product template) win.
 */
export declare function withHostBuiltinCommands<T extends Pick<Command, 'name'>>(commands: readonly T[]): Array<T | Command>;
/**
 * Keeps commands that an embedded Host can execute without owning CLI UI,
 * authentication, process lifecycle, or session-management behavior.
 */
export declare function isHostAvailableCommand(command: Pick<Command, 'name' | 'tags'>): boolean;
