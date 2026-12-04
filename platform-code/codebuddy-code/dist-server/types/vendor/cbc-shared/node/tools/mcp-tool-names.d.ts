/** Turn one MCP name component into the tool-name segment the model sees: ASCII letters, digits and `_`. */
export declare function mcpNameSegment(value: string): string;
/** Registered plugin server keys retain the manifest and declaration names. */
export declare function pluginMcpServerKey(plugin: string, server: string): string;
/** The first separator belongs to the plugin; subsequent separators belong to the server. */
export declare function parsePluginMcpServerKey(key: string): {
    plugin: string;
    server: string;
} | undefined;
/** Identify a registered plugin server, including declarations with punctuation. */
export declare function isPluginMcpServerKey(key: string): boolean;
/** Plugin names are escaped at registration; other MCP owners retain their naming policy. */
export declare function buildMcpToolName(serverKey: string, rawTool: string): string;
/** Names accepted by the MCP call API, without changing the raw wire name. */
export declare function mcpCallToolNames(serverKey: string, tool: string): string[];
/** Prefer one connected match; ambiguous connected segments must never route a call. */
export declare function resolveMcpServerBySegment<T extends {
    name: string;
    status?: string;
}>(segment: string, servers: Iterable<T>): {
    server: T | undefined;
    ambiguous: boolean;
};
//# sourceMappingURL=mcp-tool-names.d.ts.map