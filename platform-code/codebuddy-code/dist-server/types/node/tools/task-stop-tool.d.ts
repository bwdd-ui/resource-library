import { InterruptionService, Session } from '../../vendor/cbc-core/node/index.js';
import { ToolNames } from '../../vendor/cbc-shared/node/index.js';
import type { RunContext } from '@openai/agents';
import { z } from 'zod';
import { AgentTaskManager } from '../agent-task/agent-task-protocol';
import { BaseTool } from './base-tool';
import { Tool, ToolResult } from './tool-protocol';
declare const TaskStopParameters: z.ZodEffects<z.ZodObject<{
    task_id: z.ZodOptional<z.ZodString>;
    shell_id: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    task_id?: string | undefined;
    shell_id?: string | undefined;
}, {
    task_id?: string | undefined;
    shell_id?: string | undefined;
}>, {
    task_id?: string | undefined;
    shell_id?: string | undefined;
}, {
    task_id?: string | undefined;
    shell_id?: string | undefined;
}>;
export declare class TaskStopTool extends BaseTool implements Tool {
    protected readonly agentTaskManager: AgentTaskManager;
    protected readonly interruptionService: InterruptionService;
    name: ToolNames;
    description: string;
    aliases: string[];
    parameters: z.ZodEffects<z.ZodObject<{
        task_id: z.ZodOptional<z.ZodString>;
        shell_id: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        task_id?: string | undefined;
        shell_id?: string | undefined;
    }, {
        task_id?: string | undefined;
        shell_id?: string | undefined;
    }>, {
        task_id?: string | undefined;
        shell_id?: string | undefined;
    }, {
        task_id?: string | undefined;
        shell_id?: string | undefined;
    }>;
    needsApproval: boolean;
    execute(input: z.infer<typeof TaskStopParameters>, context: RunContext<Session>): Promise<ToolResult>;
    /**
     * Stop an agent sub-task via AgentTaskManager
     */
    private stopAgentTask;
    /**
     * Stop a background shell task via ToolManager
     */
    private stopBackgroundShellTask;
    private currentMainSessionId;
    private formatDuration;
}
export {};
