/**
 * `ui.press` / `ui.input` / `ui.select` 沿链分发：所有 plugin 的 hook 在上，
 * 元素自己的闭包在最底（测试下没有引擎 core，这一层由这里以 `coreResult` 补上）。
 *
 * 入参与底层答案按官方声明：`UiPressArgument { plugin, element, component, requestId, surface, link? }` →
 * `onPress(e)` / `onLinkPress(link, e)`，答 `{ element }`；`UiInputArgument { ..., kind, value }` →
 * `onSubmit(value, e)`（submit）或 `onInput(value, e)`（change，cbc 的 `onChange` 别名同样认），答 `{ element, value }`；
 * `UiSelectArgument { ..., value }` → `onSelect(value, e)`，答 `{ element, value }`。
 *
 * 闭包是它所在 plugin 环境里的一次新操作，不是链上 hook 的延续：在 hook 帧之外跑，
 * 否则它没 await 的后续 `$` 调用会在动作兑现、帧关上之后被拒（`Hook operation was cancelled or completed`），
 * settle 也就等不到它们。seat 关闭后的残留调用照旧由 registry 的生命周期拒绝。
 */
import type { HooksRegistry } from '../../../engine/hooks-registry';
import type { DrawnElement, DrawnTree } from './element-lookup';
export interface HostedAct {
    readonly drawing: DrawnTree;
    readonly element: DrawnElement;
}
export declare function pressHosted(registry: HooksRegistry, hosted: HostedAct, link: {
    readonly href: string;
} | undefined): Promise<unknown>;
export declare function inputHosted(registry: HooksRegistry, hosted: HostedAct, value: string, kind: 'change' | 'submit'): Promise<unknown>;
export declare function selectHosted(registry: HooksRegistry, hosted: HostedAct, value: string): Promise<unknown>;
//# sourceMappingURL=acts.d.ts.map