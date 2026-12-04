import { type Realm } from '../../../../../cbc-worker/node/guest/index.js';
import type { KitHost } from '../kit-host-contract';
import { type PluginTestBrand } from '../protocol';
/** realm 里执行 `MOD_TEST_KIT_SOURCE` 得到的 `module.exports`（都是 realm 值）。 */
export interface RealmKit {
    prepare(binaryName: string): void;
    install(host: KitHost, eventsText: string): void;
    run(): Promise<string>;
    facade(): object;
}
export interface TestRealmOptions {
    readonly root: string;
    readonly brand: PluginTestBrand;
    /** 测试 console 的出口。 */
    readonly stderr: (text: string) => void;
}
/**
 * 宿主读测试 realm 的值：转换都在 realm 里做（用的内建取在 kit 与测试文件之前），getter、Proxy 的 trap、`toString` 等
 * 由 realm 的内建调起，它们拿到的实参数组是 realm 的。读的过程中抛出的值交出后再抛（同 `evaluate`，见
 * `loader/isolated-import.ts` 的 `RealmBoundary.thrown`）；宿主拿到的结果只有原始值与宿主数组。
 */
export interface RealmReads {
    /** realm 的 `String(value)`；字符串原样。 */
    text(value: unknown): string;
    /** `value` 是数组时，realm 的 `Array.from(value)` 读出的元素（宿主数组）；不是数组时 `undefined`。 */
    list(value: unknown): unknown[] | undefined;
    /** realm 的 `Object.getOwnPropertyNames(value)`（宿主数组）。 */
    ownNames(value: object): string[];
}
export interface TestRealm extends RealmReads {
    readonly realm: Realm;
    /** 已执行、已 `prepare` 的 kit（`install` 由调用方在拿到宿主对象后做）；`run()` 的结果帧已按 `./realm-frames.ts` 改写。 */
    readonly kit: RealmKit;
    /**
     * 在本 realm 里执行一份测试文件 bundle，取回 `module.exports`；`inputs` 是 bundle 的输入文件（工厂顺序）。
     * `evaluation` 在顶层带 `await` 的模块体都跑完时兑现（没有这样的模块时为 `undefined`）。
     */
    evaluate(code: string, filename: string, inputs?: readonly string[]): {
        readonly exports: unknown;
        readonly evaluation?: PromiseLike<unknown>;
    };
    /** 定时器回调抛出 / 拒绝的消息，按发生顺序。 */
    thrown(): readonly string[];
    /** 清掉所有活定时器。 */
    dispose(): void;
}
/**
 * CC's text for what a test file threw while it loaded, or what its run rejected with. The message and
 * the name are read apart (a getter that throws on one keeps the other): a string `message`, else the value
 * itself when it is a string, else `<non-string error>` (`<unprintable thrown value>` when reading the message
 * throws); an empty text gives the name (`Error` when it has no string name).
 */
export declare function thrownMessageOf(error: unknown): string;
/**
 * CC's text for what a timer callback threw (the value carried out of the realm as an error, then its text):
 * a string, number, boolean or bigint as `String(v)`, an error's message (its string name when the message is
 * empty, even an empty one), `Error` for anything else (`null`, a symbol, an object with no string message).
 */
export declare function timerThrownTextOf(error: unknown): string;
/** 一次 console 调用写出的文本。 */
export declare function consoleText(args: readonly unknown[]): string;
export declare function createTestRealm(options: TestRealmOptions): TestRealm;
//# sourceMappingURL=test-realm.d.ts.map