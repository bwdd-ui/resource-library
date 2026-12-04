/** ManageColleague —— rename, pause, resume, restart, retire, delete, transfer jobs, or set a capability profile. */
import type { Session } from '../../vendor/cbc-core/node/index.js';
import type { RunContext } from '../../vendor/cbc-shared/node/index.js';
import { z } from 'zod';
import { SettingsManager } from '../settings/settings-protocol';
import { BaseTool } from './base-tool';
import { Tool, ToolCallArgumentRenderer, ToolNames, ToolResult } from './tool-protocol';
declare const ManageColleagueParameters: z.ZodObject<{
    action: z.ZodEnum<["rename", "pause", "resume", "restart", "retire", "delete", "transfer_jobs", "set_capability_profile", "approve", "reject"]>;
    agentId: z.ZodString;
    name: z.ZodOptional<z.ZodString>;
    toAgentId: z.ZodOptional<z.ZodString>;
    capabilityProfile: z.ZodOptional<z.ZodEnum<["member", "reviewer", "dispatcher"]>>;
    ownerCapability: z.ZodOptional<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    action: "resume" | "delete" | "approve" | "pause" | "rename" | "reject" | "restart" | "retire" | "transfer_jobs" | "set_capability_profile";
    agentId: string;
    name?: string | undefined;
    capabilityProfile?: "dispatcher" | "member" | "reviewer" | undefined;
    ownerCapability?: boolean | undefined;
    toAgentId?: string | undefined;
}, {
    action: "resume" | "delete" | "approve" | "pause" | "rename" | "reject" | "restart" | "retire" | "transfer_jobs" | "set_capability_profile";
    agentId: string;
    name?: string | undefined;
    capabilityProfile?: "dispatcher" | "member" | "reviewer" | undefined;
    ownerCapability?: boolean | undefined;
    toAgentId?: string | undefined;
}>;
type ManageColleagueInput = z.infer<typeof ManageColleagueParameters>;
export declare class ManageColleagueTool extends BaseTool implements Tool {
    protected readonly settingsManager?: SettingsManager;
    name: ToolNames;
    description: string;
    needsApproval: boolean;
    shouldShowInToolSearch: () => boolean;
    parameters: z.ZodObject<{
        action: z.ZodEnum<["rename", "pause", "resume", "restart", "retire", "delete", "transfer_jobs", "set_capability_profile", "approve", "reject"]>;
        agentId: z.ZodString;
        name: z.ZodOptional<z.ZodString>;
        toAgentId: z.ZodOptional<z.ZodString>;
        capabilityProfile: z.ZodOptional<z.ZodEnum<["member", "reviewer", "dispatcher"]>>;
        ownerCapability: z.ZodOptional<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
        action: "resume" | "delete" | "approve" | "pause" | "rename" | "reject" | "restart" | "retire" | "transfer_jobs" | "set_capability_profile";
        agentId: string;
        name?: string | undefined;
        capabilityProfile?: "dispatcher" | "member" | "reviewer" | undefined;
        ownerCapability?: boolean | undefined;
        toAgentId?: string | undefined;
    }, {
        action: "resume" | "delete" | "approve" | "pause" | "rename" | "reject" | "restart" | "retire" | "transfer_jobs" | "set_capability_profile";
        agentId: string;
        name?: string | undefined;
        capabilityProfile?: "dispatcher" | "member" | "reviewer" | undefined;
        ownerCapability?: boolean | undefined;
        toAgentId?: string | undefined;
    }>;
    argumentRenderer: ToolCallArgumentRenderer;
    isEnabled: (args?: {
        runContext?: RunContext<Session>;
        agent?: {
            name?: string;
        };
    }) => Promise<boolean>;
    execute(input: ManageColleagueInput, context?: RunContext<Session>): Promise<ToolResult>;
}
export {};
