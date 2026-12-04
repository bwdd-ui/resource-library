import { Logger } from '@celljs/core';
import { type BashSandboxManager as IBashSandboxManager } from '../bash-sandbox/bash-sandbox-protocol';
import { type ISandboxCLILifecycle } from '../sandbox-cli/sandbox-cli-lifecycle-protocol';
import { type SandboxRuleSyncService as ISandboxRuleSyncService } from '../sandbox-cli/sandbox-rule-sync-service';
/**
 * DI symbol for {@link SandboxPermissionGateway}.
 */
export declare const SandboxPermissionGateway: unique symbol;
export interface SandboxPathOptions {
    /**
     * auto 模式：沙箱路径上的调用免审，所以只在沙箱确实守住 auto 边界时走新路径，否则走
     * 8-Phase 规则链交审查员。需同时传 sessionId。两个条件：
     * - 本轮沙箱准备链在等待保险丝内已落定。未落定时读到的开关可能是准备中途的暂态开启，
     *   执行时沙箱却已关闭，命令会既不在沙箱内、也未经审查。
     * - 原生会话当前生效的是 auto 的 workspace-write 规则。轮中切到 auto、规则同步失败或
     *   正在重下发时，Center 里可能还是其他模式的宽写规则，免审会放过工作区外的写入。
     */
    autoMode?: boolean;
}
/**
 * Sandbox Permission Gateway — 新权限路径入口分流。
 *
 * 职责：判断当前工具目标是否应走"沙箱新路径"（跳过 8-Phase 规则链）。
 *
 * 设计原则：
 * - 分流判据：本轮沙箱执行路径是否已启用（SandboxTurnConfig.useSandboxCLI）
 * - 同一个请求只走一条路径，新旧互斥
 * - 不改动旧路径任何逻辑
 *
 * 当此 Gateway 判断走新路径时，needsApproval 返回 false，权限判断完全交由
 * SandboxOrchestrator 在执行阶段处理（ApprovalStore → 沙箱执行 → 归因 → 提权）。
 */
export interface SandboxPermissionGateway {
    /**
     * 判断工具目标（命令或文件路径）是否应走沙箱新路径。
     * 非字符串输入直接返回 false，不读取沙箱配置。
     *
     * @param sessionId 调用方会话。权限阶段据此跳过 8-Phase 时必须传：先等该会话本轮
     *   沙箱准备链落定再读开关。准备链会先把开关置为开启、启动失败后再关掉，读到这个
     *   暂态会让命令免过权限链，执行时却已不在沙箱内（与写保护、网络门禁同口径）。
     * @returns true = 走新路径（跳过 8-Phase），false = 走旧路径（8-Phase 规则链）
     */
    shouldUseSandboxPath(target: unknown, sessionId?: string, options?: SandboxPathOptions): Promise<boolean>;
}
/**
 * 默认实现：基于 SandboxConfig.enabled 判断（与 Orchestrator 同口径）。
 */
export declare class SandboxPermissionGatewayImpl implements SandboxPermissionGateway {
    protected readonly bashSandboxManager?: IBashSandboxManager;
    protected readonly sandboxRuleSyncService?: ISandboxRuleSyncService;
    protected readonly sandboxLifecycle?: ISandboxCLILifecycle;
    protected readonly logger: Logger;
    shouldUseSandboxPath(target: unknown, sessionId?: string, options?: SandboxPathOptions): Promise<boolean>;
    /** The opened native session (sub-agents share their parent's) holds auto's workspace-write rules. */
    private holdsAutoBoundary;
}
