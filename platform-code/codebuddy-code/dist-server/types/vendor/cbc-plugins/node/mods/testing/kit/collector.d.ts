import type { KitCollection } from './contracts';
/** `test(name, body)` 或 `test(name, options, body)`。 */
export declare function test(name: unknown, ...rest: unknown[]): void;
/** `describe(name, body)`：立刻同步执行 body，期间声明的 test 标题带上这一层名字。 */
export declare function describe(name: unknown, body: unknown): void;
/** `tier(t)`：整个文件一次；位置不限，跑 case 时才读。 */
export declare function tier(value: unknown): void;
/** 停止接受声明，交出已声明的 case 与文件的 tier（缺省 `user`）。 */
export declare function closeCollection(): KitCollection;
//# sourceMappingURL=collector.d.ts.map