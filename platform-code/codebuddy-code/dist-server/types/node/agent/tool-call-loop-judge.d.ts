/**
 * 工具调用循环的 jev 复核。
 *
 * 复用 ToolSearch 精排已经打通的 DecisionService（POST /v2/chat/decisions，模型
 * jev-decision）。规则命中只说明「调用次数像循环」；这里再问一次是不是原地打转，
 * 用来减少误弹窗。任何失败都返回 undefined，闸门回落原来的弹窗。
 */
import { type Session, type ToolCallLoopEvidence, type ToolCallLoopJudge as ToolCallLoopJudgeInterface, type ToolCallLoopJudgeVerdict, type ToolCallLoopRecentCall } from '../../vendor/cbc-core/node/index.js';
import { Logger } from '@genie/telemetry';
import { type DecisionService as DecisionServiceInterface } from '../decision/decision-protocol';
import { type GalileoService as GalileoServiceInterface } from '../galileo/galileo-protocol';
export declare class CliToolCallLoopJudge implements ToolCallLoopJudgeInterface {
    protected readonly decisionService?: DecisionServiceInterface;
    protected readonly logger: Logger;
    protected readonly galileo?: GalileoServiceInterface;
    private consecutiveFailures;
    private cooldownUntil;
    private cooldownLogged;
    judge(session: Session, evidence: ToolCallLoopEvidence, recentCalls: readonly ToolCallLoopRecentCall[], signal: AbortSignal): Promise<ToolCallLoopJudgeVerdict | undefined>;
    private isCoolingDown;
    private noteFailure;
    /** 复核通道的计数和耗时。伽利略没装配或上报抛错时不影响判定。 */
    private reportJudgeMetric;
}
