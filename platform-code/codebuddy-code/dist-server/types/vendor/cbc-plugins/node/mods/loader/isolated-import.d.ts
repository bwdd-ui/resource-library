export { createRealmBoundary } from './realm-boundary';
export type { RealmBoundary } from './realm-boundary-support';
export { enterRealm, inHostContext, withoutHostStores } from './realm-context';
/**
 * 一份隔离加载的导出对象（`importModuleIsolated` / `runModuleInSandbox` 的返回）对应的卸载入口：取消它的 realm
 * 挂着的计时器，此后 realm 的 `setTimeout` / `setInterval` 抛 `${plugin}: …: its environment was unloaded`。
 * 可以调多次。不是隔离加载的导出对象时为 `undefined`。
 */
export declare function realmUnloadOf(exports: unknown): (() => void) | undefined;
/**
 * 在隔离 realm 里执行一份 CJS bundle，取回它的 `module.exports`（宿主一侧的副本，`register` 换成过边界的那一个）。
 * 同步：模块有顶层 `await` 时不等它的求值（加载器走 {@link importModuleIsolated}，那里会等）。
 * 模块求值时抛出的值按 {@link RealmBoundary.loadFailure} 换过再抛。
 *
 * @param code 转译后的 CJS 单文件产物
 * @param filename 供栈帧显示（一般是 register 入口的绝对路径）
 * @param modName mod 名（错误信息用）
 */
export declare function runModuleInSandbox(code: string, filename: string, modName: string, log?: (...args: unknown[]) => void): unknown;
/**
 * 同 {@link runModuleInSandbox}，但模块有顶层 `await` 时先在 realm 里等它的求值落定（上限 10000ms，见 `withinLoadLimit`）
 * 再取导出：求值拒绝时这次加载以 {@link RealmBoundary.loadFailure} 换过的值失败。没有顶层 `await` 时与
 * {@link runModuleInSandbox} 相同。加载器（{@link importModuleIsolated}、挂载通道）走这里。
 */
export declare function loadModuleInSandbox(code: string, filename: string, modName: string, log?: (...args: unknown[]) => void, entryName?: string): Promise<unknown>;
/**
 * 隔离通道的模块加载器 —— 与 `defaultImporter` 同签名（`ModuleImporter`），可直接
 * 作为 `LoadOptions.importModule` 传入。
 *
 * Bun.Transpiler / jiti → CJS 单文件（内容寻址磁盘缓存，flavor `cjs-vm`，与 ESM 产物分键）
 * → 加固 realm 执行 → 有顶层 `await` 时在 realm 里等求值完（上限 10000ms）→ 取回 `module.exports`。
 *
 * @param entry register 模块的绝对路径
 * @param root mod 的 root。给出时源码读取/解析被限定在该 root 内（含 symlink realpath），
 *   图外或 Node/第三方包导入在执行前就被拒绝；缺省时保留旧的无约束编译（仅供无 root 的直接调用）。
 * @param env 环境（决定缓存根目录；测试可指向临时目录）
 */
export declare function importModuleIsolated(entry: string, root?: string, env?: NodeJS.ProcessEnv): Promise<unknown>;
/**
 * 只编译、写缓存，不执行：之后同一 `entry` / `root` / `env` 的 `importModuleIsolated` 直接读缓存。
 * `plugin test` 的父进程在起子进程之前调一次，各子进程（并行）不再各自冷编译同一份 hooks module。
 */
export declare function precompileModuleIsolated(entry: string, root?: string, env?: NodeJS.ProcessEnv): Promise<void>;
//# sourceMappingURL=isolated-import.d.ts.map