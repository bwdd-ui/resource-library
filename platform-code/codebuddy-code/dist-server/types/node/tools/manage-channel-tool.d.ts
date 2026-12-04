import type { Session } from '../../vendor/cbc-core/node/index.js';
import type { RunContext } from '../../vendor/cbc-shared/node/index.js';
import { z } from 'zod';
import { type ChannelCommand, type ChannelTaskPolicy } from '../agent-home/agent-home-channel-governance';
import { SettingsManager } from '../settings/settings-protocol';
import { BaseTool } from './base-tool';
import { Tool, ToolCallArgumentRenderer, ToolNames, ToolResult } from './tool-protocol';
declare const ManageChannelParameters: z.ZodObject<{
    action: z.ZodEnum<["invite", "accept", "reject", "remove", "leave", "transfer_lead", "rename", "mute", "pause", "resume", "archive", "restore", "dissolve", "purge"]>;
    channel: z.ZodString;
    memberAgentId: z.ZodOptional<z.ZodString>;
    inviteId: z.ZodOptional<z.ZodString>;
    replacementLeadId: z.ZodOptional<z.ZodString>;
    name: z.ZodOptional<z.ZodString>;
    muted: z.ZodOptional<z.ZodBoolean>;
    taskPolicy: z.ZodOptional<z.ZodEnum<["drain", "cancel", "transfer", "park"]>>;
    confirmationToken: z.ZodOptional<z.ZodString>;
    expectedRevision: z.ZodOptional<z.ZodNumber>;
    idempotencyKey: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    action: "remove" | "resume" | "accept" | "pause" | "rename" | "reject" | "archive" | "invite" | "transfer_lead" | "leave" | "mute" | "restore" | "dissolve" | "purge";
    channel: string;
    name?: string | undefined;
    muted?: boolean | undefined;
    idempotencyKey?: string | undefined;
    memberAgentId?: string | undefined;
    inviteId?: string | undefined;
    taskPolicy?: "drain" | "cancel" | "transfer" | "park" | undefined;
    replacementLeadId?: string | undefined;
    expectedRevision?: number | undefined;
    confirmationToken?: string | undefined;
}, {
    action: "remove" | "resume" | "accept" | "pause" | "rename" | "reject" | "archive" | "invite" | "transfer_lead" | "leave" | "mute" | "restore" | "dissolve" | "purge";
    channel: string;
    name?: string | undefined;
    muted?: boolean | undefined;
    idempotencyKey?: string | undefined;
    memberAgentId?: string | undefined;
    inviteId?: string | undefined;
    taskPolicy?: "drain" | "cancel" | "transfer" | "park" | undefined;
    replacementLeadId?: string | undefined;
    expectedRevision?: number | undefined;
    confirmationToken?: string | undefined;
}>;
export type ManageChannelInput = z.infer<typeof ManageChannelParameters>;
export declare class ManageChannelTool extends BaseTool implements Tool {
    protected readonly settingsManager?: SettingsManager;
    name: ToolNames;
    description: string;
    needsApproval: boolean;
    shouldShowInToolSearch: () => boolean;
    parameters: z.ZodObject<{
        action: z.ZodEnum<["invite", "accept", "reject", "remove", "leave", "transfer_lead", "rename", "mute", "pause", "resume", "archive", "restore", "dissolve", "purge"]>;
        channel: z.ZodString;
        memberAgentId: z.ZodOptional<z.ZodString>;
        inviteId: z.ZodOptional<z.ZodString>;
        replacementLeadId: z.ZodOptional<z.ZodString>;
        name: z.ZodOptional<z.ZodString>;
        muted: z.ZodOptional<z.ZodBoolean>;
        taskPolicy: z.ZodOptional<z.ZodEnum<["drain", "cancel", "transfer", "park"]>>;
        confirmationToken: z.ZodOptional<z.ZodString>;
        expectedRevision: z.ZodOptional<z.ZodNumber>;
        idempotencyKey: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        action: "remove" | "resume" | "accept" | "pause" | "rename" | "reject" | "archive" | "invite" | "transfer_lead" | "leave" | "mute" | "restore" | "dissolve" | "purge";
        channel: string;
        name?: string | undefined;
        muted?: boolean | undefined;
        idempotencyKey?: string | undefined;
        memberAgentId?: string | undefined;
        inviteId?: string | undefined;
        taskPolicy?: "drain" | "cancel" | "transfer" | "park" | undefined;
        replacementLeadId?: string | undefined;
        expectedRevision?: number | undefined;
        confirmationToken?: string | undefined;
    }, {
        action: "remove" | "resume" | "accept" | "pause" | "rename" | "reject" | "archive" | "invite" | "transfer_lead" | "leave" | "mute" | "restore" | "dissolve" | "purge";
        channel: string;
        name?: string | undefined;
        muted?: boolean | undefined;
        idempotencyKey?: string | undefined;
        memberAgentId?: string | undefined;
        inviteId?: string | undefined;
        taskPolicy?: "drain" | "cancel" | "transfer" | "park" | undefined;
        replacementLeadId?: string | undefined;
        expectedRevision?: number | undefined;
        confirmationToken?: string | undefined;
    }>;
    argumentRenderer: ToolCallArgumentRenderer;
    isEnabled: (args?: {
        runContext?: RunContext<Session>;
        agent?: {
            name?: string;
        };
    }) => Promise<boolean>;
    execute(input: ManageChannelInput, context?: RunContext<Session>): Promise<ToolResult>;
}
export declare function policyForManageChannelAction(input: ManageChannelInput): ChannelTaskPolicy | undefined;
export declare function channelCommandFromInput(input: ManageChannelInput): ChannelCommand;
export declare function defaultManageChannelIdempotencyKey(input: ManageChannelInput): string;
export {};
