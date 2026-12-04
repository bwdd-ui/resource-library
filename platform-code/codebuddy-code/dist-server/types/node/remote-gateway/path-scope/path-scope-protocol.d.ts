/**
 * 目标端路径作用域守卫的**纯契约层**。
 *
 * 阶段二 Step 2c-1。设计依据：阶段二要求「目标端验证根路径权限」；路径必须通过目标端
 * PathCodec/原生 filesystem API 处理，不能在浏览器简单 replace 或 lowerCase；WSL 是单独的
 * Linux execution environment，不把 Windows `C:\...` 与 WSL `/mnt/c/...` 视为同一资源身份；
 * UNC 需要明确单独许可，Win32 device path 与网络盘需要单独协议许可。
 *
 * **这一层只做词法判定，永远不是最终放行。** 词法判定能挡住的：相对路径、dot segment、
 * 空段、device/namespace path、UNC 未授权、驱动器相对路径、NTFS 备用数据流、保留设备名、
 * 尾点/尾空格、非法段字符、跨环境身份不匹配、不在授权根内。
 *
 * 词法判定**挡不住**的：symlink / junction / reparse point、8.3 短名、目标端真实的文件系统
 * 大小写事实、macOS 的 Unicode 规范化等价。这些必须由目标端在解析路径后用 `realpath`
 * 等原生检查兜底。所以放行结果里的 `requiresNativeRealpathCheck` 是**字面量 `true`**——
 * 类型层面就没有 `false` 这个选项，调用方无法把它当成最终结论。
 *
 * 本文件不 import `node:path`、不读 `process.platform`：判定结果必须与 Gateway 跑在哪个
 * OS 无关（Mac 上的 Gateway 判 Windows 路径，和 Windows 上的 Gateway 判同一条路径，
 * 结论必须一致）。
 *
 * 只做判定，**不产出任何“规范化后的路径字符串”**：原始路径是 opaque identity，原样转发。
 */
import type { ExecutionEnvironment } from '../../../common/remote-host/contract';
/**
 * 一根本次请求被授权访问的根路径。
 *
 * `caseSensitivity` 是**目标端探测得到的事实**，不是按平台猜的：同样的 Windows NTFS 卷
 * 可能被配置成区分大小写（WSL 挂载、开发者模式、每个目录的 case-sensitive flag）。
 * 缺省是 `'sensitive'` —— fail-closed，宁可误拒也不误放。
 */
export interface AuthorizedRoot {
    readonly executionEnvironment: ExecutionEnvironment;
    readonly rootPath: string;
    /** 目标端探测到的大小写事实；缺省按 `'sensitive'`。 */
    readonly caseSensitivity?: 'sensitive' | 'insensitive';
    /** UNC 单独许可。只对 windows 环境下以 `\\server\share` 开头的 root 有意义。 */
    readonly allowUnc?: boolean;
}
/** 路径被拒的原因。有限联合，不是自由字符串。 */
export declare const PATH_SCOPE_DENY_REASONS: readonly ["notAbsolute", "malformedPath", "dotSegment", "emptySegment", "deviceOrNamespacePath", "uncNotGranted", "driveRelative", "alternateDataStream", "reservedDeviceName", "trailingDotOrSpace", "invalidSegmentCharacter", "environmentMismatch", "noRoots", "outsideRoots"];
export type PathScopeDenyReason = (typeof PATH_SCOPE_DENY_REASONS)[number];
export declare function isPathScopeDenyReason(value: unknown): value is PathScopeDenyReason;
/**
 * 判定结果。
 *
 * 放行分支刻意**没有** `normalizedPath`/`canonicalPath` 之类的字段：本层不产出新的路径
 * 字符串，调用方必须原样转发进来的那一个。`requiresNativeRealpathCheck` 是字面量 `true`，
 * 见文件头。
 */
export type PathScopeDecision = {
    readonly allowed: true;
    readonly requiresNativeRealpathCheck: true;
    readonly root: AuthorizedRoot;
} | {
    readonly allowed: false;
    readonly reason: PathScopeDenyReason;
    readonly detail: string;
};
/**
 * 授权根本身不合法（例如 rootPath 含 dot segment、不是绝对路径、wsl 缺 distro）。
 *
 * 与「请求路径被拒」区分开：这是调用方配置错了，属于编程/配置错误，直接抛。
 */
export declare class InvalidAuthorizedRootError extends Error {
    readonly fieldName: string;
    constructor(fieldName: string, message: string);
}
