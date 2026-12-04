/**
 * 任务完成的证据校验（#11 幻影验证）。
 *
 * 智能体在看板上标「完成」必须附至少一条本机可核验的证据，并且每条都要能核实：
 * - file：路径存在（相对路径按会话 cwd 解析，允许 `~` 和 `path:行号` 写法）；
 * - commit：`git cat-file -e <sha>^{commit}` 能解析（在会话 cwd 的仓库里查，worktree 共享对象库）。
 * pr / issue / url 只能证明「有个链接」，本机核不了，可以附但不算数。
 *
 * 校验放在工具层（要碰文件系统和 git），领域层只落盘校验结果，保持纯函数。
 */
import type { AgentHomeChannelTaskRef } from './agent-home-channel-tasks';
export interface TaskEvidenceProblem {
    ref: AgentHomeChannelTaskRef;
    reason: string;
}
export interface TaskEvidenceCheck {
    /** 本机核实通过的 file / commit 引用。 */
    verified: AgentHomeChannelTaskRef[];
    problems: TaskEvidenceProblem[];
}
export declare function isLocallyVerifiableRef(ref: AgentHomeChannelTaskRef): boolean;
/** `~/x`、相对路径（按 cwd）、尾部 `:12` / `:12:3` 行列号都归一成绝对路径。 */
export declare function resolveEvidencePath(value: string, cwd: string): string;
export declare function checkTaskEvidence(refs: readonly AgentHomeChannelTaskRef[], cwd: string): Promise<TaskEvidenceCheck>;
/** 拒绝时给模型的文案：说清缺了什么、哪条核不上、怎么补。 */
export declare function taskEvidenceRefusal(taskId: string, check: TaskEvidenceCheck | undefined): string;
