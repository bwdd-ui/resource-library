import type { JsxShim } from './mod-compiler';
/**
 * 测试文件图的 JSX 绑定：一个也不声明。
 *
 * CC 的测试文件按 `/** @jsx h *\/ /** @jsxFrag Fragment *\/` 编译，`h` / `Fragment` 是测试 realm 的全局
 * （`testing/seat/test-realm.ts` 装的 hooks 环境，`./hooks-environment.ts`）：
 * - 编译后的 JSX 与裸写的 `h` / `Fragment` 在执行到时按名字读全局，`h === globalThis.h`、`Fragment === globalThis.Fragment`，
 *   替换或删掉全局之后的 JSX 用的是新值（或抛 ReferenceError）；
 * - 全局 `h` 对函数类型（`$.ui.resolve(e)` 给的构造器、测试自己的组件）照常调用，字符串类型只认 `$.ui.resolve(e)`
 *   那张表里的元素，其余（`<div>`）抛 CC 的文本；`Fragment` 是函数，得到一个纵向的 Box。
 * 图里不放 `Box` 等名字：CC 的测试 realm 没有这些全局，写 `<Box>` 而不解构会是 ReferenceError。
 */
export declare const TEST_JSX_SHIM: JsxShim;
//# sourceMappingURL=test-file-jsx.d.ts.map