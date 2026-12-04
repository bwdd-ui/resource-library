import type { ISandboxCLILifecycle } from '../sandbox-cli/sandbox-cli-lifecycle-protocol';
import type { SandboxCenterIpcClient } from '../sensitive-content/sandbox-center-ipc-client-protocol';
import type { ShellExecuteParams, ShellExecutionHandle, ShellService } from '../shell/shell-protocol';
/** 优先使用 token 执行，仅将已确认未启动的基础设施故障标记为可回退。 */
export declare function executeApprovedSandboxCommand(options: {
    lifecycle?: ISandboxCLILifecycle;
    center?: SandboxCenterIpcClient;
    shell: ShellService;
    params: ShellExecuteParams;
}): Promise<ShellExecutionHandle>;
