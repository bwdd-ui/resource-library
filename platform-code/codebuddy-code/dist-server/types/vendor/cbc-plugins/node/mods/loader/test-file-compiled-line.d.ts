/**
 * 扫描拒绝里的「编译行」（CC 的 `compiled line ${line} \`${excerpt}\``；API-ALIGNMENT V20）：测试文件的动态 `import()`
 * 与 hooks module 的 `$` 扫描（`./hooks-dollar-scan.ts`）共用。
 *
 * CC 扫描的是 `Bun.Transpiler` 的输出，行号与摘录都按 Bun 打印器重排后的代码算：注释、空行、纯类型语句都没了，
 * 每条语句独占一行，非空的块 / 类体 / 源码里跨行的对象与数组字面量展开成多行，字符串一律双引号；
 * JSX 按经典运行时编成 `h(tag, props, ...children)`，有属性时属性对象每项一行，子节点留在调用所在的行。
 * 我们手里只有 Babel 的原始 AST，这里按这套排版规则估出同一行号，并把该行所在的语句按 Bun 的样子摘出来：
 * - 行号：从 Program 走到目标节点，累加它之前会打印出的换行数；
 * - 摘录：目标所在的最内层语句若只占一行，取它的源码，去掉类型标注与注释（`($ as T).x` 连括号一起去掉）、单引号字符串改双引号、
 *   空白压成一个空格；语句跨行时，目标若在跨行对象 / 数组字面量的单行项里，摘这一项（末项不带逗号）；否则退回目标所在的源码行。
 * 估不准的地方（Bun 的其余空白规范化、调用参数换行等）登记在 V20。
 */
/** `path` 是 Program 到目标节点（含两端）。返回 Bun 输出里的行号（1 起）与该行的近似文本（未截断）。 */
export declare function compiledLineOf(source: string, nodes: readonly object[]): {
    line: number;
    text: string;
};
//# sourceMappingURL=test-file-compiled-line.d.ts.map