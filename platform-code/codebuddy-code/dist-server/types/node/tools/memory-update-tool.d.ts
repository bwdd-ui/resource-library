import { Logger } from '@genie/telemetry';
import type { RunContext } from '@openai/agents';
import { z } from 'zod';
import { Agent } from '../agent';
import { type SandboxCenterIpcClient as SandboxCenterIpcClientInterface } from '../sensitive-content/sandbox-center-ipc-client-protocol';
import { Session } from '../session';
import { BaseTool } from './base-tool';
import { MemPlatformService } from './mem-platform-service';
import { Tool, ToolNames, ToolResult } from './tool-protocol';
declare const MemoryUpdateParameters: z.ZodObject<{
    content: z.ZodString;
    reason: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    content: string;
    reason?: string | undefined;
}, {
    content: string;
    reason?: string | undefined;
}>;
export declare class MemoryUpdateTool extends BaseTool implements Tool {
    protected readonly memPlatformService: MemPlatformService;
    protected readonly logger: Logger;
    protected readonly sandboxCenterClient?: SandboxCenterIpcClientInterface;
    /** 进程级注册只做一次；客户端缺失时不注册，检测调用会按失败拒绝。 */
    private sensitiveDetectionRegistered;
    name: ToolNames;
    description: string;
    parameters: z.ZodObject<{
        content: z.ZodString;
        reason: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        content: string;
        reason?: string | undefined;
    }, {
        content: string;
        reason?: string | undefined;
    }>;
    isEnabled: (_args: {
        runContext: RunContext<Session>;
        agent: Agent;
    }) => Promise<boolean>;
    execute(input: z.infer<typeof MemoryUpdateParameters>, context: RunContext<Session>): Promise<ToolResult>;
    private registerSensitiveDetectionClient;
    /**
     * 提交前做敏感检测。命中、非主动关闭导致的跳过和调用失败都拒绝提交：
     * 检测没跑完不能当成安全；用户主动关闭检测则尊重其设置。返回给模型的文案不含命中明文。
     */
    private screenSensitiveContent;
}
export {};
