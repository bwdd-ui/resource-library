/**
 * 转译错误的文本（API-ALIGNMENT V1）。
 *
 * CC 用 `Bun.Transpiler` 转译，报错是 Bun 解析器的 `${message} (line ${line}, column ${column})`（列从 1 起）。
 * Node 下我们借 jiti 内嵌的 Babel 解析，Babel 的文本（`/: Unexpected token (2:26)`）与位置规则都不同。
 * 这里不改写 Babel 的整句，而是按 Babel 的 `reasonCode` 与位置重新读一遍源码，在两者确实对应的几类上
 * 给出 Bun 的文本（对照 Bun 1.4.3 与 `claude` 2.1.316 的实测）：
 * - `UnexpectedToken` 且没有 expected：Bun `Unexpected ${token}`，token 是该位置的源码（`;`、`)`、`else`、`=>`…）；
 *   到了文件尾是 `Unexpected end of file`，位置取最后一个字符（Bun 的文件尾位置规则）；
 * - `MissingSemicolon`：Babel 指在上一个 token 的末尾，Bun 指在下一个 token：`Expected ";" but found "${token}"`；
 * - `UnterminatedString`：`Unterminated string literal`，位置相同。
 * 其余类别（Babel 说 `expected ","` 而 Bun 说 `Expected "}"`、Bun 的 `Expected identifier but found …` 等）
 * 两边对不上：保留 Babel 的原因句，只换成 Bun 的位置格式。Bun 会从错误里恢复、一次报多条（`; ` 连接），
 * Babel 只报第一条：多出的那几条没有。
 */
/**
 * 一个 Babel 语法错误在 CC 下的文本；不是 Babel 的语法错误（没有位置）时返回 undefined，调用方保留原 message。
 * `source` 必须是 Babel 解析的那份源码（测试文件不加 JSX pragma 前缀，所以不用减行）。
 */
export declare function bunSyntaxErrorText(error: unknown, source: string): string | undefined;
//# sourceMappingURL=syntax-error-text.d.ts.map