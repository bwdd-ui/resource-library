import { Logger } from '@celljs/core';
import type { SandboxRuleContext } from '@genie/agent-client-protocol';
import { type InterruptionService as IInterruptionService, type Session } from '../../vendor/cbc-core/node/index.js';
import { type FunctionCallItem } from '../../vendor/cbc-shared/node/index.js';
import { type AcpAgentManager as IAcpAgentManager, type AcpBroadcastService as IAcpBroadcastService } from '../acp/acp-protocol';
import { type ISandboxCLILifecycle } from '../sandbox-cli/sandbox-cli-lifecycle-protocol';
import { type SandboxRuleSyncService as ISandboxRuleSyncService } from '../sandbox-cli/sandbox-rule-sync-service';
import { type SandboxTurnConfig as ISandboxTurnConfig } from '../sandbox-cli/sandbox-turn-config';
import { type SecurityReviewGate as SecurityReviewGateContract } from '../security-review/protocol';
import { type SandboxCenterIpcClient as ISandboxCenterIpcClient } from '../sensitive-content/sandbox-center-ipc-client-protocol';
import { type SandboxCenterPort as ISandboxCenterPort, type SensitiveApprovalPort as ISensitiveApprovalPort } from '../sensitive-content/sensitive-content-protocol';
export declare const SandboxWriteRuleGuard: unique symbol;
export interface SandboxWriteRuleEffect {
    targetPath: string;
    existedBefore: boolean;
    beforeExecute(): Promise<void>;
    afterSuccess(): Promise<void>;
}
export interface SandboxWriteRuleGuard {
    /**
     * 对调用方已解析好的目标做完整的网络规则裁决：问 Center、记 allow/ask/deny 审计、
     * deny 抛错、ask 走审批卡片（带命中规则，卡片的「查看拦截规则」能定位到它）。
     * 不含 `useSandboxCLI` 门控——是否受沙箱管控由调用方判定。
     */
    ensureNetworkTargetsAllowed(toolName: string, targets: readonly SandboxNetworkTarget[], session: Session | undefined, details?: {
        toolCall: FunctionCallItem;
    }, auditMetadata?: Record<string, unknown>): Promise<void>;
    ensureNetworkAllowed(toolName: string, toolInput: Record<string, any> | undefined, session: Session, details?: {
        toolCall: FunctionCallItem;
    }): Promise<void>;
    ensureReadAllowed(toolName: string, toolInput: Record<string, any> | undefined, session: Session, details?: {
        toolCall: FunctionCallItem;
    }): Promise<void>;
    ensureAllowed(toolName: string, toolInput: Record<string, any> | undefined, session: Session, details?: {
        toolCall: FunctionCallItem;
    }): Promise<void>;
    prepareWrite(toolName: string, toolInput: Record<string, any> | undefined, session: Session, details?: {
        toolCall: FunctionCallItem;
    }): Promise<SandboxWriteRuleEffect | undefined>;
    /** Rollback snapshot without an approval prompt; new files are accepted only where writes are already allowed. */
    prepareBackup(filePath: string, session: Session): Promise<SandboxWriteRuleEffect | undefined>;
}
type NetworkRuleAction = 'allow' | 'ask' | 'deny';
interface NetworkRuleDecision {
    ruleContext?: SandboxRuleContext;
    host: string;
    port?: number;
    scheme?: string;
    action: NetworkRuleAction;
    reason?: string;
    matchedRule?: string;
}
export interface SandboxNetworkTarget {
    host: string;
    port?: number;
    scheme?: string;
}
export declare class SandboxWriteRuleGuardImpl implements SandboxWriteRuleGuard {
    protected readonly turnConfig: ISandboxTurnConfig;
    protected readonly lifecycle: ISandboxCLILifecycle;
    protected readonly sandboxCenterClient?: ISandboxCenterIpcClient;
    protected readonly sandboxRuleSyncService?: ISandboxRuleSyncService;
    protected readonly logger: Logger;
    protected readonly interruptionService?: IInterruptionService;
    protected readonly securityReviewGate?: SecurityReviewGateContract;
    protected readonly acpAgentManager?: IAcpAgentManager;
    protected readonly acpBroadcastService?: IAcpBroadcastService;
    protected readonly sensitiveApprovalPort?: ISensitiveApprovalPort;
    protected readonly sandboxCenterPort?: ISandboxCenterPort;
    ensureNetworkAllowed(toolName: string, toolInput: Record<string, any> | undefined, session: Session, details?: {
        toolCall: FunctionCallItem;
    }): Promise<void>;
    ensureNetworkTargetsAllowed(toolName: string, targets: readonly SandboxNetworkTarget[], session: Session | undefined, details?: {
        toolCall: FunctionCallItem;
    }, auditMetadata?: Record<string, unknown>): Promise<void>;
    ensureNetworkApproval(toolName: string, decision: NetworkRuleDecision, session: Session, details?: {
        toolCall: FunctionCallItem;
    }, auditMetadata?: Record<string, unknown>): Promise<void>;
    private networkApprovalKey;
    private getNetworkHosts;
    /**
     * 裁决与规则屏障都只认 opened sandbox session。
     *
     * **不提供调用方 session 兜底**：调用方可能是子会话，拿它的 id 既会让屏障
     * 针对子会话打一轮规则，也会把裁决打到子会话的空表上（RuleMissing 依旧）。
     * 没有 opened session 时没有任何规则表可用，直接按既有 `ipc_fail` 放行，
     * 与文件路径（无 opened session 直接返回 undefined）保持一致。
     */
    private getNetworkRuleDecision;
    ensureReadAllowed(toolName: string, toolInput: Record<string, any> | undefined, session: Session, details?: {
        toolCall: FunctionCallItem;
    }): Promise<void>;
    ensureAllowed(toolName: string, toolInput: Record<string, any> | undefined, session: Session, details?: {
        toolCall: FunctionCallItem;
    }): Promise<void>;
    prepareWrite(toolName: string, toolInput: Record<string, any> | undefined, session: Session, details?: {
        toolCall: FunctionCallItem;
    }): Promise<SandboxWriteRuleEffect | undefined>;
    prepareBackup(filePath: string, session: Session): Promise<SandboxWriteRuleEffect | undefined>;
    private ensureWriteAskApproved;
    private revalidateAppearedWrite;
    private createEffect;
    private isFileBackupEnabled;
    private shouldModifyBackupBeforeWrite;
    private shouldRegisterCreatedFileForRollback;
    private maybeModifyBackupBeforeWrite;
    private getModifyBackupExcludedPathOptions;
    private isModifyBackupSupportedPlatform;
    private supportsAutoGrantRuleEffect;
    private getPlatform;
    private modifyBackup;
    private rememberSessionFileApproval;
    private addAutoGrantRuleForCreatedPath;
    private statPath;
    private matchRuntimeRuleOrDeny;
    private matchRuntimeRule;
    /**
     * 等当前代际的规则落到 Center。
     *
     * 复用引擎的 `ensureSessionRulesApplied`：它自己发起（不依赖 onSessionReady
     * 回调是否已跑到）、同代际 single-flight、已 applied 时零 RPC。
     *
     * @returns true = 规则已就绪，可以裁决；false = 没等到（配置缺失 / Center
     *          不可达 / 反复换代），调用方按各自既有 fail-open 口径处理。
     */
    private waitForRulesAppliedOrFailOpen;
    private isReadSensitiveDetectionEnabled;
    /**
     * 写工具会加载已存在文件的原文。企业托管开启读前检测时，先补一次读裁决，
     * 让 Edit / Write / MultiEdit / NotebookEdit 与 Read 一样在原文进入工具前落定。
     * 规则层的读 ask 不在这里弹：写工具的授权仍以写裁决为准。
     */
    private ensureOriginalReadAllowed;
    /**
     * 读裁决为 deny 时的出口。读前检测命中企业「仅禁止」规则时，center 直接合成 deny，
     * 这类拒绝记敏感保护审计、给敏感保护文案，与外发扫描的策略拒绝同口径；其余按文件规则拒绝。
     */
    private denyRead;
    private appendSensitiveReadAudit;
    private sensitivePlaintexts;
    private sensitiveRuleNames;
    /**
     * decide_file 读前检测命中（allow 升成 ask）。可见选项取命中项下发的 askOptions，
     * 即企业规则的 policy；落定前不放行读，审批不可用时拒绝。
     *
     * 结果记进会话授权：工具结果进模型前的外发扫描按同一份授权放行或加密，不再弹第二次。
     */
    private ensureSensitiveReadApproved;
    /** 按本次 decide_file 的 detectionId 建加密条目；失败返回 undefined，由调用方拒绝本次读。 */
    private protectSensitiveRead;
    private getRuntimeMatchTimeoutMs;
    private getApprovalTimeoutMs;
    private isBlockingRule;
    private getOperationAction;
    private getTargetPath;
    private appendFileApprovalAudit;
    private shouldRecordAllowAudit;
    private getMatchedRule;
    private getToolCallId;
    private normalizeTargetPath;
    private getDirectoryApprovalContext;
    private requestApproval;
    private handleApprovalTimeout;
    private findMainSessionSafe;
    private getAcpAgentForSession;
    private buildSyntheticApprovalItem;
    private buildApprovalMetadata;
    private ensureStableToolCallId;
}
export {};
