import type { McpConfig, McpDataValue } from './mcp-protocol';
/** Descriptor identity comes from a command invocation or a declared URL endpoint. */
export declare function pluginMcpSignature(config: McpConfig, includeEnvironment?: boolean): string | undefined;
export interface SuppressedPluginMcpServer {
    name: string;
    duplicateOf: string;
    configured: boolean;
}
/** Compare each eligible declaration with configured endpoints, then with retained plugin descriptors. */
export declare function suppressDuplicatePluginMcpServers(plugins: McpDataValue, configured: McpDataValue, inactive?: ReadonlySet<string>): {
    servers: McpDataValue;
    suppressed: SuppressedPluginMcpServer[];
};
/** Duplicate diagnostics retain raw declaration names and the winning source. */
export declare function pluginMcpSuppressionMessage(entry: SuppressedPluginMcpServer): {
    message: string;
    hint: string;
    log: string;
};
