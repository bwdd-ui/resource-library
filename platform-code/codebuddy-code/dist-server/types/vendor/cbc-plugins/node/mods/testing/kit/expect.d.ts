/**
 * `expect(received, message?)`。
 *
 * 失败文本：`${message === undefined ? '' : message + '\n\n'}expect(received).${via}${not ? 'not.' : ''}${name}()\n\nExpected: ${not ? 'not ' : ''}${expected}\nReceived: ${shown}`；
 * `.resolves` / `.rejects` 反向兑现时：`Received promise ${resolved|rejected} with ${format(value)}`。
 * 头一行不回显匹配器参数；没有 diff。错误是 `name === 'AssertionError'` 的普通 Error。
 *
 * 匹配器都是无名函数（栈帧里写作 `<anonymous>`）；同步失败在匹配器里直接抛出，`.resolves` / `.rejects` 的以拒绝交出。
 * `expect` 本体、`expect(x)`、`.not` / `.resolves` / `.rejects` 都是普通对象，同 CC：不冻结，测试文件可以改写或添加属性，
 * 改的只是它手上的那一份（每次 `expect(x)` 都造新的一组）；只有非对称 probe 是冻结的（`./asymmetric.ts`）。
 */
import { type AsymmetricFactories } from './asymmetric';
/** `expect` 函数本体加六个非对称工厂。 */
export type KitExpect = ((received: unknown, message?: unknown) => unknown) & AsymmetricFactories;
/** 造 `expect`（每个 realm 一份）：函数本体上挂着六个工厂，都可写、可删。 */
export declare function createExpect(): KitExpect;
//# sourceMappingURL=expect.d.ts.map