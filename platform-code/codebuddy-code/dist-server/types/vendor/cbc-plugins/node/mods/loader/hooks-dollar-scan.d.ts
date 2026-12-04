/** 扫描拒绝（CC `ScanRefusal`）：文本不带 plugin 名前缀，由加载失败那一行加上。 */
export declare class HooksScanRefusal extends Error {
    readonly name = "ScanRefusal";
}
export interface HooksScanOptions {
    /**
     * 入口是 inline plugin 的 `register.js`（`../testing/seat/inline-plugins.ts`）：CC 写进去的是测试文件经 Bun 打印后的
     * 函数文本，按 `.js` 原样扫，行号即 Bun 排版下的行（每条语句一行……）、不带摘录。我们的函数文本保留源码排版，
     * 所以行号按 `./test-file-compiled-line.ts` 的 Bun 排版规则估出。
     */
    readonly inline?: boolean;
}
/**
 * 扫描一个 hooks module 的入口；`$` 用法不合 CC 规则时返回拒绝（文本为
 * `${file}, compiled line ${n} \`${excerpt}\`: ${construct}; $ is always spelled …`），否则 `undefined`。
 * 解析不了时返回 `undefined`：语法错误由编译那一步按原样报。
 */
export declare function hooksDollarRefusal(source: string, file: string, options?: HooksScanOptions): HooksScanRefusal | undefined;
//# sourceMappingURL=hooks-dollar-scan.d.ts.map