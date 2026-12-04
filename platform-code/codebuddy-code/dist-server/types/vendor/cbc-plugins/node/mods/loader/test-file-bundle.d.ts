import { type ModBundle } from './mod-compiler';
export interface TestFileBundleOptions {
    /** plugin 根目录。 */
    readonly root: string;
    /** 测试文件（绝对路径）。 */
    readonly file: string;
    /** 报错里的名字 = 测试文件相对 root 的路径（CC `pluginName: relative(root, file)`，如 `tests/x.test.ts`）。 */
    readonly pluginName: string;
}
export declare const SCAN_TAIL = "; $ is always spelled $.noun.event(...) at the call site, on is always on(\"<event>\", hook), and next.to always next.to(e, \"<tier>\")";
/** 摘录超过 80 个字符时截断加 `...`（与 CC 相同）。 */
export declare function excerptOf(text: string): string;
/** @throws Error 解析 / 导入名 / 语法失败（message 即 report 的文件级 `error`）。 */
export declare function bundleTestFile(options: TestFileBundleOptions): Promise<ModBundle>;
//# sourceMappingURL=test-file-bundle.d.ts.map