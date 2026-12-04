/** DeleteColleague —— remove one persistent Agent Home teammate. */
import type { Session } from '../../vendor/cbc-core/node/index.js';
import type { RunContext } from '../../vendor/cbc-shared/node/index.js';
import { z } from 'zod';
import { SettingsManager } from '../settings/settings-protocol';
import { BaseTool } from './base-tool';
import { Tool, ToolCallArgumentRenderer, ToolNames, ToolResult } from './tool-protocol';
declare const DeleteColleagueParameters: z.ZodObject<{
    agentId: z.ZodString;
}, "strip", z.ZodTypeAny, {
    agentId: string;
}, {
    agentId: string;
}>;
type DeleteColleagueInput = z.infer<typeof DeleteColleagueParameters>;
export declare class DeleteColleagueTool extends BaseTool implements Tool {
    protected readonly settingsManager?: SettingsManager;
    name: ToolNames;
    description: string;
    needsApproval: boolean;
    shouldShowInToolSearch: () => boolean;
    parameters: z.ZodObject<{
        agentId: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        agentId: string;
    }, {
        agentId: string;
    }>;
    argumentRenderer: ToolCallArgumentRenderer;
    isEnabled: (args?: {
        runContext?: RunContext<Session>;
        agent?: {
            name?: string;
        };
    }) => Promise<boolean>;
    execute(input: DeleteColleagueInput, context?: RunContext<Session>): Promise<ToolResult>;
}
export {};
