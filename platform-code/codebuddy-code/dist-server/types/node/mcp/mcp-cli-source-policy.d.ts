/** Classifies a full `process.argv` (node and script first). */
export type PluginOrchestrationClassifier = (argv: readonly string[]) => boolean;
/**
 * The CLI registers this when it declares its command tree, so the decision follows the option arity
 * commander parses with. Without that tree there is no `plugin eval` or `plugin test` to dispatch, and the
 * exact `plugin test` spelling never builds the container, so an unregistered process is not isolated.
 */
export declare function registerPluginOrchestrationClassifier(classify: PluginOrchestrationClassifier): void;
/**
 * `plugin eval`, `plugin eval init` and `plugin test` parents only orchestrate child processes and use no
 * MCP themselves: from process start they read, expand and connect no ambient MCP source. Prompts and
 * option values that merely contain these words remain normal sessions.
 */
export declare function isPluginOrchestrationInvocation(argv?: readonly string[]): boolean;
export declare function requiresStrictMcpConfig(argv?: readonly string[]): boolean;
