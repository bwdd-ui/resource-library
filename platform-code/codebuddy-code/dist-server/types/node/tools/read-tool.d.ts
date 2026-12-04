import { Session } from '../../vendor/cbc-core/node/index.js';
import { ToolArg, ToolNames } from '../../vendor/cbc-shared/node/index.js';
import { Workspace } from '@genie/runtime';
import { Logger } from '@genie/telemetry';
import type { RunContext } from '@openai/agents';
import { z } from 'zod';
import { BaseTool } from './base-tool';
import { ReadFileStateService, Tool, ToolCallArgumentRenderer, ToolResult } from './tool-protocol';
declare const ReadParameters: z.ZodObject<{
    file_path: z.ZodString;
    offset: z.ZodOptional<z.ZodNumber>;
    limit: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    file_path: string;
    offset?: number | undefined;
    limit?: number | undefined;
}, {
    file_path: string;
    offset?: number | undefined;
    limit?: number | undefined;
}>;
export declare class ReadTool extends BaseTool implements Tool {
    protected readonly workspace: Workspace;
    protected readonly readFileStateService: ReadFileStateService;
    protected readonly logger: Logger;
    name: ToolNames;
    isConcurrencySafe(): boolean;
    aliases: string[];
    parameters: z.ZodObject<{
        file_path: z.ZodString;
        offset: z.ZodOptional<z.ZodNumber>;
        limit: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        file_path: string;
        offset?: number | undefined;
        limit?: number | undefined;
    }, {
        file_path: string;
        offset?: number | undefined;
        limit?: number | undefined;
    }>;
    argumentRenderer: ToolCallArgumentRenderer;
    resolveNeedPermissionArgs(runContext: RunContext, input: z.infer<typeof ReadParameters>, callId?: string): ToolArg[];
    execute(input: z.infer<typeof ReadParameters>, context: RunContext<Session>): Promise<ToolResult>;
    /**
     * PostToolUse hook 的 tool_response 必须是工具真实输出（文件内容）。
     * rawResponse.file 只是读取范围元数据，供 REPL 单元格与 ACP 展示消费；若交给
     * tool-manager 的默认提取，它会用 rawResponse 完全顶替 content，宿主审计/分流
     * 就再也拿不到文件正文。这里让范围元数据不参与 hook 载荷，其余沿用默认语义。
     */
    extractRawResponse(result: ToolResult): unknown;
    private validateToolParams;
    private readFileContent;
    private readFileContentStreaming;
    /**
     * 在 token 上限内能放下多少行：先按 token 比例估一个窗口，再按实际估算值收缩，
     * 保证模型照这个 limit 重试一次就能读成功（Issue #179730）。
     */
    private fitLineBudget;
    private processFileContent;
    private formatContentWithLineNumbers;
    private readJupyterNotebook;
    private formatJupyterNotebook;
    /**
     * 检查文件是否为图片文件。按 ViewImage 接受的扩展名判断，不区分模型——
     * 图片统一引导到 ViewImage（由它按主模型能力决定返回图片还是文字描述）。
     */
    private isImageFile;
}
export {};
