/**
 * ChannelTasks —— 频道任务板（黑板 + 单写者认领）。
 *
 * 事件经 applyChannelTaskEvent 落板 + transcript（kind=task），再定向叫醒。
 * 纪律：先 claim 再动手；产出写文件 / 分支，refs 只传引用不贴正文。
 * 只对 Agent Home 自治表面开放（TUI / 通用 ACP / 子代理拿不到）。
 */
import type { Session } from '../../vendor/cbc-core/node/index.js';
import type { RunContext } from '../../vendor/cbc-shared/node/index.js';
import { Logger } from '@genie/telemetry';
import { z } from 'zod';
import { type ChannelHistoryKind } from '../agent-home/agent-home-channel-history';
import { type AgentHomeRemoteTaskStatus } from '../agent-home/agent-home-channel-task-remote-status';
import { type AgentHomeChannelTask } from '../agent-home/agent-home-channel-tasks';
import { ChannelWakeService } from '../agent-home/channel-wake-service';
import { SettingsManager } from '../settings/settings-protocol';
import { BaseTool } from './base-tool';
import { Tool, ToolCallArgumentRenderer, ToolNames, ToolResult } from './tool-protocol';
/** Stable machine-facing board projection; the default list response remains text. */
export declare function formatChannelTaskBoardStructured(input: {
    board: {
        version: number;
        tasks: AgentHomeChannelTask[];
        nextTaskId?: number;
    };
    channel: {
        id: string;
        name: string;
        leadAgentId?: string;
        memberAgentIds: string[];
        mutedAgentIds?: string[];
    };
    coordination: {
        schema: 2;
        mode: 'sqlite' | 'json';
        epoch?: string;
        revision: number;
        sourceHash?: string;
    };
    remoteStatuses?: ReadonlyMap<string, AgentHomeRemoteTaskStatus>;
}): {
    channel: {
        id: string;
        name: string;
        leadAgentId?: string;
        memberAgentIds: string[];
        mutedAgentIds: string[];
    };
    board: {
        version: number;
        nextTaskId?: number;
        taskCount: number;
    };
    tasks: Array<AgentHomeChannelTask & {
        remoteStatus?: AgentHomeRemoteTaskStatus;
        remoteReview?: 'pending';
    }>;
    coordination: {
        schema: 2;
        mode: 'sqlite' | 'json';
        epoch?: string;
        revision: number;
        sourceHash?: string;
    };
    remoteStatuses?: Array<{
        taskId: string;
        status: AgentHomeRemoteTaskStatus;
    }>;
};
export declare class ChannelTasksTool extends BaseTool implements Tool {
    protected readonly logger: Logger;
    protected readonly wakeService?: ChannelWakeService;
    protected readonly settingsManager?: SettingsManager;
    name: ToolNames;
    description: string;
    needsApproval: boolean;
    shouldShowInToolSearch: () => boolean;
    parameters: z.ZodObject<{
        action: z.ZodEnum<["list", "get", "history", "pin", "unpin", "create", "update", "delete", "claim", "complete", "review", "release", "dispatch", "escalate", "route"]>;
        listFormat: z.ZodOptional<z.ZodEnum<["text", "json"]>>;
        channel: z.ZodOptional<z.ZodString>;
        taskId: z.ZodOptional<z.ZodString>;
        dryRun: z.ZodOptional<z.ZodBoolean>;
        messageId: z.ZodOptional<z.ZodString>;
        subject: z.ZodOptional<z.ZodString>;
        detail: z.ZodOptional<z.ZodString>;
        assignAgentId: z.ZodOptional<z.ZodString>;
        computerId: z.ZodOptional<z.ZodString>;
        executorId: z.ZodOptional<z.ZodString>;
        coordinationRole: z.ZodOptional<z.ZodEnum<["specialist", "critic", "arbiter", "synthesizer"]>>;
        correlationId: z.ZodOptional<z.ZodString>;
        dependsOnStepIds: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
        limit: z.ZodOptional<z.ZodNumber>;
        before: z.ZodOptional<z.ZodString>;
        beforeCursor: z.ZodOptional<z.ZodString>;
        kind: z.ZodOptional<z.ZodEnum<["message", "task", "system"]>>;
        pinnedOnly: z.ZodOptional<z.ZodBoolean>;
        historyFormat: z.ZodOptional<z.ZodEnum<["text", "json"]>>;
        refs: z.ZodOptional<z.ZodArray<z.ZodObject<{
            kind: z.ZodEnum<["issue", "file", "pr", "commit", "url"]>;
            value: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            value: string;
            kind: "file" | "url" | "commit" | "pr" | "issue";
        }, {
            value: string;
            kind: "file" | "url" | "commit" | "pr" | "issue";
        }>, "many">>;
        state: z.ZodOptional<z.ZodEnum<["accepted", "rejected"]>>;
        reason: z.ZodOptional<z.ZodString>;
        attempt: z.ZodOptional<z.ZodNumber>;
        stepId: z.ZodOptional<z.ZodString>;
        evidenceRefs: z.ZodOptional<z.ZodArray<z.ZodObject<{
            kind: z.ZodEnum<["issue", "file", "pr", "commit", "url"]>;
            value: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            value: string;
            kind: "file" | "url" | "commit" | "pr" | "issue";
        }, {
            value: string;
            kind: "file" | "url" | "commit" | "pr" | "issue";
        }>, "many">>;
        reviewerRole: z.ZodOptional<z.ZodEnum<["critic", "arbiter", "lead", "user", "agent"]>>;
        result: z.ZodOptional<z.ZodObject<{
            summary: z.ZodString;
            evidenceRefs: z.ZodOptional<z.ZodArray<z.ZodObject<{
                kind: z.ZodEnum<["issue", "file", "pr", "commit", "url"]>;
                value: z.ZodString;
            }, "strip", z.ZodTypeAny, {
                value: string;
                kind: "file" | "url" | "commit" | "pr" | "issue";
            }, {
                value: string;
                kind: "file" | "url" | "commit" | "pr" | "issue";
            }>, "many">>;
            checks: z.ZodOptional<z.ZodArray<z.ZodObject<{
                name: z.ZodString;
                status: z.ZodEnum<["passed", "failed"]>;
                detail: z.ZodOptional<z.ZodString>;
            }, "strip", z.ZodTypeAny, {
                name: string;
                status: "failed" | "passed";
                detail?: string | undefined;
            }, {
                name: string;
                status: "failed" | "passed";
                detail?: string | undefined;
            }>, "many">>;
            executorId: z.ZodOptional<z.ZodString>;
            correlationId: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            summary: string;
            correlationId?: string | undefined;
            evidenceRefs?: {
                value: string;
                kind: "file" | "url" | "commit" | "pr" | "issue";
            }[] | undefined;
            executorId?: string | undefined;
            checks?: {
                name: string;
                status: "failed" | "passed";
                detail?: string | undefined;
            }[] | undefined;
        }, {
            summary: string;
            correlationId?: string | undefined;
            evidenceRefs?: {
                value: string;
                kind: "file" | "url" | "commit" | "pr" | "issue";
            }[] | undefined;
            executorId?: string | undefined;
            checks?: {
                name: string;
                status: "failed" | "passed";
                detail?: string | undefined;
            }[] | undefined;
        }>>;
        requestId: z.ZodOptional<z.ZodString>;
        assignments: z.ZodOptional<z.ZodArray<z.ZodObject<{
            subject: z.ZodString;
            detail: z.ZodOptional<z.ZodString>;
            assignAgentId: z.ZodString;
            computerId: z.ZodOptional<z.ZodString>;
            coordinationRole: z.ZodOptional<z.ZodEnum<["specialist", "critic", "arbiter", "synthesizer"]>>;
            correlationId: z.ZodOptional<z.ZodString>;
            stepId: z.ZodOptional<z.ZodString>;
            dependsOnStepIds: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
            refs: z.ZodOptional<z.ZodArray<z.ZodObject<{
                kind: z.ZodEnum<["issue", "file", "pr", "commit", "url"]>;
                value: z.ZodString;
            }, "strip", z.ZodTypeAny, {
                value: string;
                kind: "file" | "url" | "commit" | "pr" | "issue";
            }, {
                value: string;
                kind: "file" | "url" | "commit" | "pr" | "issue";
            }>, "many">>;
        }, "strip", z.ZodTypeAny, {
            subject: string;
            assignAgentId: string;
            detail?: string | undefined;
            refs?: {
                value: string;
                kind: "file" | "url" | "commit" | "pr" | "issue";
            }[] | undefined;
            computerId?: string | undefined;
            stepId?: string | undefined;
            correlationId?: string | undefined;
            coordinationRole?: "specialist" | "critic" | "arbiter" | "synthesizer" | undefined;
            dependsOnStepIds?: string[] | undefined;
        }, {
            subject: string;
            assignAgentId: string;
            detail?: string | undefined;
            refs?: {
                value: string;
                kind: "file" | "url" | "commit" | "pr" | "issue";
            }[] | undefined;
            computerId?: string | undefined;
            stepId?: string | undefined;
            correlationId?: string | undefined;
            coordinationRole?: "specialist" | "critic" | "arbiter" | "synthesizer" | undefined;
            dependsOnStepIds?: string[] | undefined;
        }>, "many">>;
        routeIntake: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            human: z.ZodBoolean;
            text: z.ZodString;
            pointsAt: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
            strength: z.ZodOptional<z.ZodEnum<["explicit", "inferred"]>>;
        }, "strip", z.ZodTypeAny, {
            id: string;
            text: string;
            human: boolean;
            strength?: "explicit" | "inferred" | undefined;
            pointsAt?: string[] | undefined;
        }, {
            id: string;
            text: string;
            human: boolean;
            strength?: "explicit" | "inferred" | undefined;
            pointsAt?: string[] | undefined;
        }>, "many">>;
        routeDecisions: z.ZodOptional<z.ZodArray<z.ZodObject<{
            triggerId: z.ZodString;
            kind: z.ZodEnum<["accept", "attach", "ignore", "stop"]>;
            ticketId: z.ZodOptional<z.ZodString>;
            title: z.ZodOptional<z.ZodString>;
            acknowledgement: z.ZodOptional<z.ZodString>;
            note: z.ZodOptional<z.ZodString>;
            reason: z.ZodOptional<z.ZodString>;
            explicitTarget: z.ZodOptional<z.ZodBoolean>;
            rules: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
            executorAgentId: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            kind: "ignore" | "accept" | "stop" | "attach";
            triggerId: string;
            reason?: string | undefined;
            title?: string | undefined;
            note?: string | undefined;
            rules?: string[] | undefined;
            ticketId?: string | undefined;
            acknowledgement?: string | undefined;
            executorAgentId?: string | undefined;
            explicitTarget?: boolean | undefined;
        }, {
            kind: "ignore" | "accept" | "stop" | "attach";
            triggerId: string;
            reason?: string | undefined;
            title?: string | undefined;
            note?: string | undefined;
            rules?: string[] | undefined;
            ticketId?: string | undefined;
            acknowledgement?: string | undefined;
            executorAgentId?: string | undefined;
            explicitTarget?: boolean | undefined;
        }>, "many">>;
        routeHandbacks: z.ZodOptional<z.ZodArray<z.ZodObject<{
            ticketId: z.ZodString;
            triggerId: z.ZodString;
            reason: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            reason: string;
            triggerId: string;
            ticketId: string;
        }, {
            reason: string;
            triggerId: string;
            ticketId: string;
        }>, "many">>;
        escalate: z.ZodOptional<z.ZodObject<{
            mode: z.ZodEnum<["nudge", "release"]>;
            taskIds: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
            maxStaleMs: z.ZodOptional<z.ZodNumber>;
        }, "strip", z.ZodTypeAny, {
            mode: "release" | "nudge";
            taskIds?: string[] | undefined;
            maxStaleMs?: number | undefined;
        }, {
            mode: "release" | "nudge";
            taskIds?: string[] | undefined;
            maxStaleMs?: number | undefined;
        }>>;
    }, "strip", z.ZodTypeAny, {
        action: "route" | "list" | "complete" | "history" | "delete" | "create" | "review" | "get" | "update" | "release" | "dispatch" | "claim" | "escalate" | "pin" | "unpin";
        kind?: "message" | "system" | "task" | undefined;
        reason?: string | undefined;
        detail?: string | undefined;
        messageId?: string | undefined;
        attempt?: number | undefined;
        result?: {
            summary: string;
            correlationId?: string | undefined;
            evidenceRefs?: {
                value: string;
                kind: "file" | "url" | "commit" | "pr" | "issue";
            }[] | undefined;
            executorId?: string | undefined;
            checks?: {
                name: string;
                status: "failed" | "passed";
                detail?: string | undefined;
            }[] | undefined;
        } | undefined;
        taskId?: string | undefined;
        requestId?: string | undefined;
        subject?: string | undefined;
        state?: "rejected" | "accepted" | undefined;
        before?: string | undefined;
        channel?: string | undefined;
        refs?: {
            value: string;
            kind: "file" | "url" | "commit" | "pr" | "issue";
        }[] | undefined;
        limit?: number | undefined;
        dryRun?: boolean | undefined;
        computerId?: string | undefined;
        stepId?: string | undefined;
        correlationId?: string | undefined;
        evidenceRefs?: {
            value: string;
            kind: "file" | "url" | "commit" | "pr" | "issue";
        }[] | undefined;
        coordinationRole?: "specialist" | "critic" | "arbiter" | "synthesizer" | undefined;
        reviewerRole?: "user" | "agent" | "critic" | "arbiter" | "lead" | undefined;
        executorId?: string | undefined;
        dependsOnStepIds?: string[] | undefined;
        escalate?: {
            mode: "release" | "nudge";
            taskIds?: string[] | undefined;
            maxStaleMs?: number | undefined;
        } | undefined;
        assignAgentId?: string | undefined;
        pinnedOnly?: boolean | undefined;
        listFormat?: "json" | "text" | undefined;
        beforeCursor?: string | undefined;
        historyFormat?: "json" | "text" | undefined;
        assignments?: {
            subject: string;
            assignAgentId: string;
            detail?: string | undefined;
            refs?: {
                value: string;
                kind: "file" | "url" | "commit" | "pr" | "issue";
            }[] | undefined;
            computerId?: string | undefined;
            stepId?: string | undefined;
            correlationId?: string | undefined;
            coordinationRole?: "specialist" | "critic" | "arbiter" | "synthesizer" | undefined;
            dependsOnStepIds?: string[] | undefined;
        }[] | undefined;
        routeIntake?: {
            id: string;
            text: string;
            human: boolean;
            strength?: "explicit" | "inferred" | undefined;
            pointsAt?: string[] | undefined;
        }[] | undefined;
        routeDecisions?: {
            kind: "ignore" | "accept" | "stop" | "attach";
            triggerId: string;
            reason?: string | undefined;
            title?: string | undefined;
            note?: string | undefined;
            rules?: string[] | undefined;
            ticketId?: string | undefined;
            acknowledgement?: string | undefined;
            executorAgentId?: string | undefined;
            explicitTarget?: boolean | undefined;
        }[] | undefined;
        routeHandbacks?: {
            reason: string;
            triggerId: string;
            ticketId: string;
        }[] | undefined;
    }, {
        action: "route" | "list" | "complete" | "history" | "delete" | "create" | "review" | "get" | "update" | "release" | "dispatch" | "claim" | "escalate" | "pin" | "unpin";
        kind?: "message" | "system" | "task" | undefined;
        reason?: string | undefined;
        detail?: string | undefined;
        messageId?: string | undefined;
        attempt?: number | undefined;
        result?: {
            summary: string;
            correlationId?: string | undefined;
            evidenceRefs?: {
                value: string;
                kind: "file" | "url" | "commit" | "pr" | "issue";
            }[] | undefined;
            executorId?: string | undefined;
            checks?: {
                name: string;
                status: "failed" | "passed";
                detail?: string | undefined;
            }[] | undefined;
        } | undefined;
        taskId?: string | undefined;
        requestId?: string | undefined;
        subject?: string | undefined;
        state?: "rejected" | "accepted" | undefined;
        before?: string | undefined;
        channel?: string | undefined;
        refs?: {
            value: string;
            kind: "file" | "url" | "commit" | "pr" | "issue";
        }[] | undefined;
        limit?: number | undefined;
        dryRun?: boolean | undefined;
        computerId?: string | undefined;
        stepId?: string | undefined;
        correlationId?: string | undefined;
        evidenceRefs?: {
            value: string;
            kind: "file" | "url" | "commit" | "pr" | "issue";
        }[] | undefined;
        coordinationRole?: "specialist" | "critic" | "arbiter" | "synthesizer" | undefined;
        reviewerRole?: "user" | "agent" | "critic" | "arbiter" | "lead" | undefined;
        executorId?: string | undefined;
        dependsOnStepIds?: string[] | undefined;
        escalate?: {
            mode: "release" | "nudge";
            taskIds?: string[] | undefined;
            maxStaleMs?: number | undefined;
        } | undefined;
        assignAgentId?: string | undefined;
        pinnedOnly?: boolean | undefined;
        listFormat?: "json" | "text" | undefined;
        beforeCursor?: string | undefined;
        historyFormat?: "json" | "text" | undefined;
        assignments?: {
            subject: string;
            assignAgentId: string;
            detail?: string | undefined;
            refs?: {
                value: string;
                kind: "file" | "url" | "commit" | "pr" | "issue";
            }[] | undefined;
            computerId?: string | undefined;
            stepId?: string | undefined;
            correlationId?: string | undefined;
            coordinationRole?: "specialist" | "critic" | "arbiter" | "synthesizer" | undefined;
            dependsOnStepIds?: string[] | undefined;
        }[] | undefined;
        routeIntake?: {
            id: string;
            text: string;
            human: boolean;
            strength?: "explicit" | "inferred" | undefined;
            pointsAt?: string[] | undefined;
        }[] | undefined;
        routeDecisions?: {
            kind: "ignore" | "accept" | "stop" | "attach";
            triggerId: string;
            reason?: string | undefined;
            title?: string | undefined;
            note?: string | undefined;
            rules?: string[] | undefined;
            ticketId?: string | undefined;
            acknowledgement?: string | undefined;
            executorAgentId?: string | undefined;
            explicitTarget?: boolean | undefined;
        }[] | undefined;
        routeHandbacks?: {
            reason: string;
            triggerId: string;
            ticketId: string;
        }[] | undefined;
    }>;
    argumentRenderer: ToolCallArgumentRenderer;
    isEnabled: (args?: {
        runContext?: RunContext<Session>;
        agent?: {
            name?: string;
        };
    }) => Promise<boolean>;
    execute(input: {
        action?: string;
        listFormat?: 'text' | 'json';
        channel?: string;
        taskId?: string;
        dryRun?: boolean;
        messageId?: string;
        subject?: string;
        detail?: string;
        assignAgentId?: string;
        computerId?: string;
        executorId?: string;
        coordinationRole?: 'specialist' | 'critic' | 'arbiter' | 'synthesizer';
        correlationId?: string;
        dependsOnStepIds?: string[];
        state?: 'accepted' | 'rejected';
        reason?: string;
        attempt?: number;
        stepId?: string;
        evidenceRefs?: {
            kind: 'issue' | 'file' | 'pr' | 'commit' | 'url';
            value: string;
        }[];
        reviewerRole?: 'critic' | 'arbiter' | 'lead' | 'user' | 'agent';
        limit?: number;
        before?: string;
        beforeCursor?: string;
        kind?: ChannelHistoryKind;
        pinnedOnly?: boolean;
        historyFormat?: 'text' | 'json';
        refs?: {
            kind: 'issue' | 'file' | 'pr' | 'commit' | 'url';
            value: string;
        }[];
        result?: {
            summary: string;
            evidenceRefs?: {
                kind: 'issue' | 'file' | 'pr' | 'commit' | 'url';
                value: string;
            }[];
            checks?: {
                name: string;
                status: 'passed' | 'failed';
                detail?: string;
            }[];
            executorId?: string;
            correlationId?: string;
        };
        requestId?: string;
        assignments?: {
            subject: string;
            detail?: string;
            assignAgentId: string;
            computerId?: string;
            coordinationRole?: 'specialist' | 'critic' | 'arbiter' | 'synthesizer';
            correlationId?: string;
            stepId?: string;
            dependsOnStepIds?: string[];
            refs?: {
                kind: 'issue' | 'file' | 'pr' | 'commit' | 'url';
                value: string;
            }[];
        }[];
        escalate?: {
            mode: 'nudge' | 'release';
            taskIds?: string[];
            maxStaleMs?: number;
        };
        routeIntake?: {
            id: string;
            human: boolean;
            text: string;
            pointsAt?: string[];
            strength?: 'explicit' | 'inferred';
        }[];
        routeDecisions?: {
            triggerId: string;
            kind: 'accept' | 'attach' | 'ignore' | 'stop';
            ticketId?: string;
            title?: string;
            acknowledgement?: string;
            note?: string;
            reason?: string;
            explicitTarget?: boolean;
            rules?: string[];
            executorAgentId?: string;
        }[];
        routeHandbacks?: {
            ticketId: string;
            triggerId: string;
            reason: string;
        }[];
    }, context?: RunContext<Session>): Promise<ToolResult>;
}
