/**
 * 测试下的 surface 与组件表（对应 CC 的 `RENDER_SURFACE_NAMES` 与各 surface 的元素表）。
 *
 * 测试下四个 surface 全部可用（生产的 `HOST_SURFACES` 只有 terminal/desktop），元素表按 CC 2.1.316 逐项；
 * 与 `../../../host/element-tables.ts` 的差异登记在 `API-ALIGNMENT.md` V14，不改生产表。
 * 生产表另带 cbc 自己的 `Fragment` / `Component`，这里不带：surface gate 只问 CC 表里的元素。
 */
export type TestSurface = 'terminal' | 'desktop' | 'vscode' | 'mobile';
export declare const TEST_SURFACES: readonly TestSurface[];
/** 每个 surface 可画的元素（按 CC 2.1.316）。 */
export declare const TEST_SURFACE_ELEMENTS: Readonly<Record<TestSurface, readonly string[]>>;
/** `ui.render` 的组件名（含 `Placed`）。 */
export declare const TEST_RENDER_COMPONENTS: readonly string[];
export declare function isTestSurface(value: unknown): value is TestSurface;
/** 某 surface 是否画得出某元素（mounted 动作的 surface gate）。 */
export declare function surfaceDraws(surface: TestSurface, element: string): boolean;
//# sourceMappingURL=surfaces.d.ts.map