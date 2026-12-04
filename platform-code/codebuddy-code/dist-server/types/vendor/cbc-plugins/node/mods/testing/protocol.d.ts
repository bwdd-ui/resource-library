/**
 * `plugin test` 的跨进程 / 跨层契约。
 *
 * 一条 report 行（子进程 stdout）、一个文件的结果、品牌词的派生规则都在这里定义，
 * agent-cli 的 runner 与 cbc-plugins 的 seat / kit 共用同一份。
 *
 * 本文件**零运行时依赖**：kit（`./kit/*`）在加固 realm 里跑，打包时会把这里的常量
 * 一起带进去，所以不能 import 任何 Node 内建或其它模块。
 *
 * 品牌词：cbc-plugins 不读 product identity（依赖方向 agent-cli → cbc-*），由 agent-cli
 * 的 fast path 解析后以 {@link PluginTestBrand} 传进来。CC 里的 `claude`（二进制名）
 * 对应 `binaryName`；`Claude Code`（产品名）对应 `cliName`。
 */
/** 品牌词：由 agent-cli 从 `resolveProductIdentity()` 取出后传入。 */
export interface PluginTestBrand {
    /** 命令入口名（CC 的 `claude`），例如 `codebuddy`。 */
    readonly binaryName: string;
    /** 产品显示名（CC 的 `Claude Code`），例如 `CodeBuddy Code`。 */
    readonly cliName: string;
}
/** 一个 test 的结果。`ms` 为原始浮点，格式化在父进程做。 */
export interface PluginTestResult {
    readonly title: string;
    readonly ms: number;
    /** `null` = 通过。 */
    readonly failure: string | null;
}
/** 一个测试文件的结果（子进程写成一条 report 行）。 */
export interface PluginTestFileReport {
    /** 父进程传入的绝对路径，原样回写；父进程据此校验。 */
    readonly file: string;
    readonly results: readonly PluginTestResult[];
    /** 文件没加载 / 没跑完；父进程打印成 `(fail) the file did not load`。 */
    readonly error?: string;
}
/** 被测 plugin 可落的层（CC `PluginTier` = `Tier` 去掉 `core`）。 */
export type PluginTestTier = 'prepend' | 'user' | 'append' | 'builtin';
/** 顺序即 CC `PLUGIN_TIERS`。 */
export declare const PLUGIN_TEST_TIERS: readonly PluginTestTier[];
/** CC `PLUGIN_TIERS_TEXT`，出现在 `tier(...)` / inline plugins 的报错里。 */
export declare const PLUGIN_TIERS_TEXT = "'prepend', 'user', 'append' or 'builtin'";
/** 测试自己的 hooks 以这个 plugin 名挂在 `builtin` 层。 */
export declare const SEAT_PLUGIN_NAME = "test";
/** 测试文件 import 的模块名（API 兼容名，不是品牌）。 */
export declare const KIT_MODULE_SPECIFIERS: readonly string[];
/** kit 门面恰好导出这五个名字（与 CC 相同）。 */
export declare const KIT_EXPORT_NAMES: readonly string[];
/** 合成结果行的标题。 */
export declare const FILE_RAN_TO_ITS_END = "the file ran to its end";
/** 每个 test 的缺省超时（CC kit `TIMEOUT_MS`）。 */
export declare const TEST_TIMEOUT_MS = 5000;
/** 真实定时器的延迟上限（CC `DELAY_MAX_MS`）。 */
export declare const DELAY_MAX_MS = 2147483647;
/** report 行前缀，注意结尾的空格（CC `claude-plugin-test-report `）。 */
export declare function reportMarkOf(brand: PluginTestBrand): string;
/** 每个 seat 的临时目录前缀（CC `claude-plugin-test-`，放在 `os.tmpdir()` 下）。 */
export declare function tempPrefixOf(brand: PluginTestBrand): string;
/** plugin test 加载 plugin 时用的来源 id（CC `${basename}@claude-plugin-test`）。 */
export declare function sourceIdOf(brand: PluginTestBrand, basename: string): string;
/** 消息前缀（CC `claude plugin test: `）。 */
export declare function messagePrefixOf(brand: PluginTestBrand): string;
/** kit 在未安装时的报错（文本同 CC 的 kit，二进制名按品牌）。 */
export declare function kitNotInstalledText(binaryName: string): string;
/**
 * 控制字符转义（同 CC）：`< 0x20`（tab 除外）与 `0x7F..0x9F` 写成 `\uXXXX`（小写十六进制）。
 * 文件头、标题、每行失败文本与测试里的 console 输出都过这一道；换行在此之前已被拆开。
 */
export declare function escapeControl(text: string): string;
/** 文件级错误的结果。 */
export declare function fileErrorReport(file: string, error: string): PluginTestFileReport;
/** 文件跑完后追加的合成失败行，恒为 `[0.00ms]`。 */
export declare function endedRow(failure: string): PluginTestResult;
//# sourceMappingURL=protocol.d.ts.map