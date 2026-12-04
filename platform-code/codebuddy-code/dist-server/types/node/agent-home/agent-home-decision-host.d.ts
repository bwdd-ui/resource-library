/**
 * Agent Home 同事的裁决席位：`canUseTool`。
 *
 * 为什么必须占这个席位：
 * `--print` 的同事进程没有任何本地 UI，内核的 print 判据会在起手就把 ask 收敛成 deny
 * （"Cannot prompt the user from a non-interactive (--print) session"）。而 `canUseTool`
 * 是内核唯一承认的「这个会话背后真的有人能答」的席位——工具权限、嵌套问答、PTC ask、
 * 沙箱写盘规则都先读它，读到就不再走本地弹窗。
 *
 * 所以这里由 Agent Home 自己占住席位：同事要裁决 → 投给"我的分身" → 分身（或再往上的
 * 用户）在网页上点一下 → 控制信封回到同事的 job 收件箱 → 这里把结果返回给内核。
 *
 * 共享工具（repl / sandbox / ask）一行都不用改：没有绑定 canUseTool 的进程行为逐字不变，
 * 非 Agent Home 用户完全不受影响。
 */
import { type Session } from '../../vendor/cbc-core/node/index.js';
type Decision = {
    method: 'resolveApproval';
    id: string;
    decision: 'allow' | 'allowAll' | 'deny' | 'rejectAndExitPlan';
} | {
    method: 'respondToWidget';
    entryId: string;
    value: string;
};
/**
 * job 收件箱收到控制信封时先问这里：这张卡是不是我们挂出去的宿主裁决。
 * 返回 true 表示已经被这里消费，不要再按频道/中断队列那套去匹配。
 */
export declare function settleAgentHomeDecision(entryId: string, decision: Decision): boolean;
/**
 * 给同事会话占住 canUseTool 席位。重复调用安全；不是同事就不动（返回 false）。
 */
export declare function ensureAgentHomeDecisionHost(session: Session): boolean;
export {};
