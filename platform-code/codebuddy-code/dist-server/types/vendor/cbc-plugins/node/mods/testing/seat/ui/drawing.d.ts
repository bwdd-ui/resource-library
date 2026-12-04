import type { DrawnElement } from './element-lookup';
import type { TestSurface } from './surfaces';
/** 链答案里的树：官方答案就是元素本身；cbc 早期的 `{ tree }` / `{ element }` 信封照收。 */
export declare function treeOfAnswer(answer: unknown): unknown;
export interface Drawing {
    readonly tree: DrawnElement | null;
    /** surface 不画的第一个元素名；有则整棵树被拒。 */
    readonly refusedElement?: string;
}
/** 序列化一棵树；`plugin` 是没有出处标记的元素的属主。 */
export declare function drawingOf(answer: unknown, plugin: string, surface: TestSurface): Drawing;
/** 树里的 `Client` 元素（有 key 与 module 的）。 */
export interface ClientSpot {
    readonly key: string;
    readonly module: string;
    readonly props: unknown;
    readonly element: DrawnElement;
}
export declare function clientsIn(tree: DrawnElement | null): ClientSpot[];
//# sourceMappingURL=drawing.d.ts.map