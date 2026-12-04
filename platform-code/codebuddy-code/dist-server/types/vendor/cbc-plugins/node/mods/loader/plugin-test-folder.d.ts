import { type PluginTestBrand, type PluginTestTier } from '../testing/protocol';
import { type LoadedMod } from './load-mod';
import { type PluginManifestRead } from './plugin-manifest';
export interface PluginTestFolder {
    /** 绝对路径（调用方已 resolve）。 */
    readonly root: string;
    /** `basename(root)`；manifest 存根时也是 plugin 名。 */
    readonly basename: string;
    /** 生效的 plugin 名（manifest 的 name，存根时 = basename）。 */
    readonly name: string;
    readonly manifest: PluginManifestRead;
    /** `hooks/hooks.json` 列出的模块（相对 hooks 目录）。 */
    readonly modules: readonly string[];
}
export interface CheckPluginTestFolderOptions {
    readonly tier: PluginTestTier;
    readonly brand: PluginTestBrand;
    /** 本产品自带的 builtin plugin 名（builtin 同名拒绝用）；缺省为空。 */
    readonly builtinNames?: ReadonlySet<string>;
}
/** @throws Error message 即 `${bin} plugin test: ` 之后的文本。 */
export declare function checkPluginTestFolder(root: string, options: CheckPluginTestFolderOptions): Promise<PluginTestFolder>;
export interface LoadPluginTestFolderOptions {
    readonly tier: PluginTestTier;
    /** `test(name, { options })`。 */
    readonly options?: Readonly<Record<string, unknown>>;
    readonly env?: NodeJS.ProcessEnv;
    readonly onDebug?: (line: string) => void;
    /** 给出时校验失败的报错带 CC 的来源尾巴 ` (settings.json pluginConfigs["<basename>@<bin>-plugin-test"].options)`。 */
    readonly brand?: PluginTestBrand;
    /** CC 的警告：存的值不在 `options` 里的每个键一条（不带 plugin 名前缀），先于校验报出。 */
    readonly onWarn?: (line: string) => void;
}
export declare function loadPluginTestFolder(folder: PluginTestFolder, options: LoadPluginTestFolderOptions): Promise<LoadedMod>;
/**
 * 把被测 plugin 的 hooks module 编进隔离通道的缓存（与 seat 里 `loadPluginTestFolder` 同一个 entry、root、缓存根），
 * 不执行。冷编译（大的模块图要几秒）因此在父进程只做一次，不落在每个子进程第一个测试的超时里。
 * 编译失败不报：子进程照旧自己编译，失败文本由它按 CC 的样子报出。
 */
export declare function precompilePluginTestFolder(folder: PluginTestFolder, env?: NodeJS.ProcessEnv): Promise<void>;
//# sourceMappingURL=plugin-test-folder.d.ts.map