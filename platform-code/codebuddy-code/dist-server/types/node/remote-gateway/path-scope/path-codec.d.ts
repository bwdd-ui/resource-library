/**
 * 目标端路径的**纯字符串**解析（词法层）。
 *
 * 阶段二 Step 2c-1。**不 import `node:path`，不读 `process.platform`**：同一个路径字符串
 * 不管 Gateway 跑在哪个 OS 上，解析结论必须完全一致（一台 Mac 上的 Gateway 要能正确判定
 * Windows 目标的路径）。解析只看传入的 `ExecutionEnvironment`，绝不用运行平台推断。
 *
 * ## 只解析、不规范化
 *
 * 返回值里的 `segments` 是**供判定的解析结果**，不是“规范化后的路径字符串”。本层绝不产出
 * 一个可以拿去转发/落盘的路径——原始字符串是 opaque identity，必须原样转发（见
 * `docs` 里 `OpaqueResourcePath` 的注释）。因此这里不做：分隔符替换、大小写折叠、
 * `path.resolve`、URI 解码、dot segment 折叠。
 *
 * ## 为什么 dot segment 拒绝而不是折叠
 *
 * `/work/demo/../secret` 词法上折叠成 `/work/secret` 后就“在根内”了。但目标端可能存在
 * symlink/junction，折叠结果未必等于真实解析结果；而一旦这里先折叠、再交给目标端解析，
 * 目标端看到的就已经是被我们改过的字符串了。所以选择 **fail-closed：拒绝**。
 */
import type { ExecutionEnvironment } from '../../../common/remote-host/contract';
import type { PathScopeDenyReason } from './path-scope-protocol';
export type ParsedPathKind = 'posix' | 'windows-drive' | 'windows-unc';
export type ParsedEnvironmentPath = {
    readonly ok: true;
    readonly kind: ParsedPathKind;
    /** 锚点：posix/wsl 是 `/`；windows-drive 是盘符（已 ASCII 大写）；windows-unc 是 `\\server\share`。 */
    readonly anchor: string;
    readonly segments: readonly string[];
} | {
    readonly ok: false;
    readonly reason: PathScopeDenyReason;
    readonly detail: string;
};
/**
 * 按执行环境解析路径。
 *
 * 返回的 `segments` 只供判定使用；本函数**不产出**任何可转发的规范化路径字符串。
 */
export declare function parseEnvironmentPath(environment: ExecutionEnvironment, raw: unknown): ParsedEnvironmentPath;
