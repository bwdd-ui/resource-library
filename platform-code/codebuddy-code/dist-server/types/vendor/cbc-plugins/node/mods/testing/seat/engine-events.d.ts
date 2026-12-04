/**
 * kit 的事件表与 `on` 模式的宿主侧校验（CC 由扫描器在 `test` 模块加载时拒绝）。
 * 名单是 CC 2.1.316 的引擎调用点，**固定**，不随 cbc 的 op 表变化。
 */
import type { KitEventTable } from '../kit-host-contract';
export declare const KIT_EVENT_TABLE: KitEventTable;
/** `KIT_EVENT_TABLE` 的 JSON 文本（`kit.install(host, eventsText)` 的第二个参数）。 */
export declare function kitEventsText(): string;
/**
 * 一个测试 `on` 模式被拒在哪一步：`scan`（CC 扫描 `test` 的注册模块时，文本要拼上模块路径与行号）
 * 或 `build`（CC 构造 `$` 时，`the $ build failed (...)`）。
 *
 * 测试里没有 plugin 自带接口的视图：`on('foo.bar')` 这类名一律按「没有已加载的 plugin 提供 `$.foo`」拒绝。
 */
export declare function onPatternRefusal(pattern: string): {
    readonly stage: 'scan' | 'build';
    readonly text: string;
} | undefined;
/** 校验一个测试 `on(pattern, ...)` 的模式；不合法返回 CC 的报错文本，合法返回 undefined。 */
export declare function checkOnPattern(pattern: string): string | undefined;
//# sourceMappingURL=engine-events.d.ts.map