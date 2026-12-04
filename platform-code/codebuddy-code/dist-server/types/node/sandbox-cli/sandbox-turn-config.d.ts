export declare const SandboxTurnConfig: unique symbol;
export interface SandboxTurnConfig {
    useSandboxCLI: boolean;
    /** 文件备份：是否启用 */
    enableFileBackup: boolean;
    /** Successful native enable acknowledgment for this Turn; not merely the requested switch. */
    modifyBackupConfirmed?: boolean;
    /** 文件备份：总大小上限（MB） */
    fileBackupMaxSizeMB?: number;
    /** 文件备份：单文件备份阈值（MB） */
    modifyBackupThresholdMB?: number;
    /** safe-delete 运行时保护是否启用（来自 sandbox config） */
    safeDeleteRuntimeEnabled: boolean;
    /** 当前 filesystem.allowWrite 是否已包含 allow-all 路径 */
    configAllowsAllWritePath: boolean;
    /** 沙箱规则采用的权限模式，决定规则宽严；从 auto 进入的 plan 按 auto 计。 */
    permissionMode?: string;
    /** 本轮最终沙箱规则 profile。auto（含从 auto 进入的 plan）只允许写工作区等明确放行的目录。 */
    ruleProfile?: SandboxTurnRuleProfile;
}
export type SandboxTurnRuleProfile = 'sandbox-disabled' | 'default-strict' | 'auto-workspace-write' | 'fullAccess-relaxed';
export declare class SandboxTurnConfigImpl implements SandboxTurnConfig {
    useSandboxCLI: boolean;
    enableFileBackup: boolean;
    modifyBackupConfirmed: boolean;
    fileBackupMaxSizeMB?: number;
    modifyBackupThresholdMB?: number;
    safeDeleteRuntimeEnabled: boolean;
    configAllowsAllWritePath: boolean;
    permissionMode?: string;
    ruleProfile?: SandboxTurnRuleProfile;
}
