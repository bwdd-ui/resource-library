import type { EventInput, EventResult, JsxElement } from '../types';
import type { DispatchOptions } from './hook-context';
/** Walk explicit element data while leaving host component handles opaque. */
export declare function renderHookElements(tree: JsxElement, surface: unknown, options: DispatchOptions, dispatch: (input: EventInput, options: DispatchOptions) => Promise<EventResult>): Promise<JsxElement>;
//# sourceMappingURL=hook-render-elements.d.ts.map