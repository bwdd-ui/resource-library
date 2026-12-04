import { Application, ApplicationLifecycle, Logger } from '@celljs/core';
import { FileVersionStore } from '@genie/cbc-checkpoint';
import { SessionHistoryCleanService, type SessionHistoryCleanupOptions, type SessionHistoryCleanupResult, SessionManager } from '../../vendor/cbc-core/node/index.js';
import { type IPrewarmStateService } from '../prewarm/prewarm-protocol';
import { CliSettingSourcesProvider, SettingsManager } from '../settings';
export { ENV_KEY_CODEBUDDY_SESSION_HISTORY_CLEANUP, isSessionHistoryCleanupEnabled } from './session-history-clean-flag';
export declare class SessionHistoryCleanServiceImpl implements SessionHistoryCleanService, ApplicationLifecycle<Application> {
    protected readonly logger: Logger;
    protected readonly settingsManager: SettingsManager;
    protected readonly cliSettingSourcesProvider?: CliSettingSourcesProvider;
    protected readonly fileVersionStore: FileVersionStore;
    protected readonly sessionManager?: SessionManager;
    protected readonly prewarmState?: IPrewarmStateService;
    private cleanupInterval?;
    private startupTimeout?;
    initialize(): void;
    start(): Promise<void>;
    stop(): void;
    cleanup(): Promise<void>;
    cleanupLocalData(options?: SessionHistoryCleanupOptions): Promise<SessionHistoryCleanupResult>;
    private runCleanup;
    private createCleanupResult;
    private resolveExplicitDays;
    /**
     * 本次清理使用的保留期；`undefined` 表示无法确定，调用方不得删除任何数据。
     * 显式 `days` 优先；否则读 USER 档配置。
     */
    private resolveRetentionDays;
    private ensureStorageDir;
    private getSessionFilesRecursively;
    private getSessionMetaFilePath;
    private deleteExpiredSessionFile;
    private getSessionJsonlLayout;
    private isSessionJsonlInUse;
    private isLikelyMainSessionId;
    private isLikelySubagentSessionId;
    private cleanupSessionArtifactsForJsonl;
    private cleanupOrphanSessionArtifacts;
    private cleanupOrphanSubagentArtifactDirs;
    private cleanupOrphanSessionDir;
    private hasGeneratedChild;
    private cleanupGeneratedChildren;
    private cleanupOldPathRecursively;
    private pathExists;
    private removeEmptyDirectory;
    private isTraceCleanupCandidate;
    /**
     * Clean up expired trace files from all project directories.
     * Uses the same retention period as session history (cleanupPeriodDays).
     */
    private cleanupExpiredTraces;
    private cleanupSafeAuxiliaryPaths;
    /**
     * 读用户配置的保留期。USER 档被 `--setting-sources` 排除、或读取失败时返回 `undefined`，
     * 不回落到内置默认值——「用户没配」（SettingsManager 给默认 30）与「读不到」必须区分开。
     * `isScopeAllowed` 缺席（直构造单测的窄 fake）按可读处理。
     */
    private readConfiguredRetentionDays;
}
