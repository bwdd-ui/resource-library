/**
 * 跨界编码（`../kit-host-contract.ts` 的「数据只以字符串过界」）。
 *
 * 同一份源码两边都用：kit 打进 realm 后用 realm 的 `JSON`，宿主直接 import 用宿主的 `JSON`。
 * 类型一律按 `Object.prototype.toString` 的标签认，不用 `instanceof`（跨 realm 不成立）。
 *
 * 两种写法：
 * - 保真（{@link encodeCrossing}，realm 交给宿主的值，如 `$` 的入参）：保留 `undefined`（对象成员与数组元素）、
 *   `-0`/`NaN`/`±Infinity`、`bigint`、`Date`、`RegExp`、`Map`、`Set`、`Error`（name/message）、包装对象、稀疏数组的洞、
 *   循环与共享引用。函数与 symbol 抛克隆错误；其余类实例按普通对象写（原型不带，同 structured clone）。
 * - vmClone（{@link encodeVmClone}，宿主交进 realm 的值）：只有普通对象与数组。数组按下标逐个读，其余对象都成
 *   普通对象、只带 `Object.keys` 列出的成员（`Map` / `Date` 等因此成 `{}`）；函数成员丢掉、数组里的函数成
 *   `undefined`、读时抛错的成员当作不在；`__proto__` 照普通键带过去。hook 的 `e` 另要整体深冻结。
 *
 * ## 编码形状（线上格式，两边必须一致）
 *
 * JSON 能原样表示的原始值（字符串、有限非 `-0` 数、布尔、`null`）照写；其余每个值都是一个带 `#` 标签的节点，
 * 普通对象也包一层（`{ "#": "o", v: [[key, node], ...] }`），所以对象自己带 `#` 键也不会和标签混淆。
 * 容器带 `i`（出现序号），再次出现写成 `{ "#": "@", i }`，循环与共享引用按同一身份重建。
 * 被冻结的对象 / 数组带 `z: 1`，解码后照样冻结（引擎交给 hook 的 `e` 是冻结的）。
 */
/** 编码；`label` 用在不能克隆时的报错里（`$.${event} argument`）。 */
export declare function encodeCrossing(value: unknown, label?: string): string;
/** 按 vmClone 编码（宿主交进 realm 的值：`$` 调用的结果、流的每一步……）；`frozen` 时整体深冻结。 */
export declare function encodeVmClone(value: unknown, options?: {
    readonly frozen?: boolean;
}): string;
/** 解码：在调用方所在 realm 里重建。 */
export declare function decodeCrossing(text: string): unknown;
/** `decodeCrossing(encodeCrossing(value))`：把任意（含另一 realm 的）值复制进当前 realm。 */
export declare function copyIntoRealm<T>(value: T, label?: string): T;
/**
 * `decodeCrossing(encodeVmClone(value, options))`：按 vmClone 把值复制进当前 realm。hook 收到的 `e`
 * 用 `{ frozen: true }`，`next(...)` 兑现的值不冻结。
 */
export declare function vmCloneIntoRealm<T>(value: T, options?: {
    readonly frozen?: boolean;
}): T;
//# sourceMappingURL=crossing.d.ts.map