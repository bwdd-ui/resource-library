import { type ModuleLinkFacts } from './module-links';
/** 一个文件的链接事实（`./module-links.ts`），外加最早的动态 `import()`。 */
export interface FileScan extends ModuleLinkFacts {
    /** 第一个动态 `import()` 在 Bun 输出里的行（1 起）与该行的近似文本（`./test-file-compiled-line.ts`）。 */
    readonly dynamicImport?: {
        readonly line: number;
        readonly text: string;
    };
}
export interface Node {
    readonly type: string;
    readonly [key: string]: unknown;
}
/** 解析出原始 AST；语法错误时抛出 Babel 的错误（hooks module 的 `$` 扫描 `./hooks-dollar-scan.ts` 同用）。 */
export declare function parseProgram(source: string, filename: string): Node | undefined;
export declare function scanFile(source: string, filename: string): FileScan | undefined;
//# sourceMappingURL=test-file-scan.d.ts.map