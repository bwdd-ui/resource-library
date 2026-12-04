/**
 * `claude-code/testing` 在 realm 里的入口：`gen-worker-source.mjs` 以本文件为 entry，打成
 * `../kit-source.generated.ts` 里的 `MOD_TEST_KIT_SOURCE`（CJS）。
 *
 * 宿主（`../seat/test-realm.ts`）在测试文件的 realm 里执行这份源码、取回 `module.exports`，先后调
 * `prepare(binaryName)` 与 `install(host, eventsText)`；测试文件 import 到的是 `facade()`；文件加载完，宿主调 `run()`。
 *
 * 门面上每个可调用的东西（含 `expect` 的六个工厂与 `mock.*`）在 `install` 之前都抛 `kitNotInstalledText(binaryName)`。
 * CC 的声明与 `expect` 不经过宿主，这道检查是我们加的；包了这一层的函数仍按 CC 同名导出的样子摆：
 * `name` / `length` 同 CC（`SIGNATURES`），`expect` 与 `mock` 不冻结（可改写、可加属性），
 * `mock.*` 像 CC 的函数声明那样带自己的 `prototype`、可以 `new`，其余是箭头函数。
 *
 * 契约见 `./contracts.ts`、`../kit-host-contract.ts`。
 */
import type { KitHost } from '../kit-host-contract';
/** 门面：恰好五个导出名（`KIT_EXPORT_NAMES`）。门面本身冻结，挂在上面的 `expect` / `mock` 不冻结。 */
export interface KitFacade {
    readonly describe: unknown;
    readonly expect: unknown;
    readonly mock: unknown;
    readonly test: unknown;
    readonly tier: unknown;
}
/** 记下品牌化报错用的命令名；须在 `install` 之前调用。 */
export declare function prepare(binaryName: string): void;
/** 装上宿主与事件表；第二次调用抛 `the kit is installed once`。 */
export declare function install(host: KitHost, eventsText: string): void;
/**
 * 关闭声明（即使随后发现还没装好），依次跑完所有 case，兑现为 `PluginTestResult[]` 的 JSON 文本；
 * 宿主再按 CC 的规则检查它的形状。
 */
export declare function run(): Promise<string>;
/** 测试文件 import 到的门面（每个 realm 一份；门面本身冻结）。 */
export declare function facade(): KitFacade;
//# sourceMappingURL=index.d.ts.map