import { type PluginTestBrand, type PluginTestFileReport, type PluginTestResult } from './protocol';
export interface RunTestFileOptions {
    /** plugin 根目录（绝对路径）。 */
    readonly root: string;
    /** 测试文件（绝对路径，已确认在 root 内）。 */
    readonly file: string;
    readonly brand: PluginTestBrand;
    /** 读 bundle 缓存根等；缺省 `process.env`。 */
    readonly env?: NodeJS.ProcessEnv;
    /** 测试 `console.*` 的出口；缺省 `process.stderr.write`。 */
    readonly stderr?: (text: string) => void;
    /** 调试日志（CC debug log）；缺省丢弃。 */
    readonly debug?: (line: string) => void;
}
/** kit 的 JSON 文本 → `PluginTestResult[]`，形状不对就拒绝。 */
export declare function resultsOf(text: unknown): PluginTestResult[];
export declare function runTestFile(options: RunTestFileOptions): Promise<PluginTestFileReport>;
//# sourceMappingURL=run-file.d.ts.map