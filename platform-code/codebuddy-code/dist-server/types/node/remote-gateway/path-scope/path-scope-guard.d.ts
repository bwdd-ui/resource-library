/**
 * 路径作用域守卫（词法层）。
 *
 * 阶段二 Step 2c-1。判定「给定一个路径字符串 + 执行环境 + 一组授权根，能不能放它过去」。
 *
 * **放行不是最终结论**：结果里的 `requiresNativeRealpathCheck` 是字面量 `true`，调用方必须
 * 让目标端再跑 `realpath` 等原生检查（symlink/junction/reparse point/8.3 短名/真实大小写/
 * macOS Unicode 归一化等价都超出了词法层的能力）。见 `path-scope-protocol.ts` 文件头。
 *
 * 本文件不 import `node:path`、不读 `process.platform`：判定结论必须与 Gateway 所在 OS 无关。
 */
import type { ExecutionEnvironment } from '../../../common/remote-host/contract';
import { type AuthorizedRoot, type PathScopeDecision } from './path-scope-protocol';
/** 解析后的授权根：带着解析出的 anchor / segments 与大小写事实。 */
export interface ParsedAuthorizedRoot {
    readonly root: AuthorizedRoot;
    readonly environment: ExecutionEnvironment;
    readonly kind: 'posix' | 'windows-drive' | 'windows-unc';
    readonly anchor: string;
    readonly segments: readonly string[];
    readonly caseSensitivity: 'sensitive' | 'insensitive';
    readonly allowUnc: boolean;
}
/**
 * 解析一根授权根。非法时抛 `InvalidAuthorizedRootError`（这是调用方配置错了，不是请求被拒）。
 *
 * wsl 的 distro 校验复用 common 的 `assertExecutionEnvironment`，不自己再写一份。
 */
export declare function parseAuthorizedRoot(root: AuthorizedRoot): ParsedAuthorizedRoot;
export interface PathScopeInput {
    readonly environment: ExecutionEnvironment;
    readonly path: string;
}
/**
 * 判定一个路径是否落在任一授权根内。
 *
 * 判定顺序（顺序本身是安全语义）：
 * 1. 路径非字符串/空串 → `malformedPath`；
 * 2. roots 为空 → `noRoots`；
 * 3. 挑出环境身份相同的 roots（posix=posix；windows=windows；wsl 需 kind 与 distro 都相同，
 *    用 `executionEnvironmentKey` 比）；一个都没有 → `environmentMismatch`；
 * 4. 用 path-codec 解析路径，失败则透传其 reason；
 * 5. 解析为 UNC 时，只有存在 `allowUnc === true` **且自身是 UNC** 的 root 才继续，否则
 *    `uncNotGranted`；
 * 6. 逐个 root 做按段前缀包含；命中即放行（带 `requiresNativeRealpathCheck: true`），
 *    全都不命中 → `outsideRoots`。
 *
 * 注意第 3 步的 roots 过滤只保留**身份相同**的根，所以 windows 请求不会命中 wsl root，
 * 不同 distro 的 wsl 也互不命中。
 */
export declare function checkPathInScope(input: PathScopeInput, roots: readonly ParsedAuthorizedRoot[]): PathScopeDecision;
