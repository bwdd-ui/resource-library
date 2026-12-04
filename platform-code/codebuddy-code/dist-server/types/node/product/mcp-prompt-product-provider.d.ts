import { Logger } from '@celljs/core';
import { Command, ProductConfiguration, ProductProvider } from '@genie/product';
import { McpManager } from '../mcp';
/**
 * MCP prompt product provider that converts MCP server prompts into commands.
 * Commands are named with format: mcpName:promptName
 */
/** MCP prompt commands retain their raw request address independently of the visible command. */
export interface McpPromptCommand extends Command {
    mcpInfo: {
        serverName: string;
        promptName: string;
    };
}
export declare class McpPromptProductProvider implements ProductProvider {
    scope: "runtime";
    priority: number;
    volatile: boolean;
    protected readonly mcpManager: McpManager;
    protected readonly logger: Logger;
    provide(): Promise<ProductConfiguration>;
    private loadMcpPrompts;
    private convertPromptToCommand;
}
