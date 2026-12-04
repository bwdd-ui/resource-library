import type { On } from '../../types/claude-code';
import type { KitSeatEnd, KitSeatSpec } from '../kit-host-contract';
import { type PluginTestBrand, type PluginTestTier } from '../protocol';
import { type WorkInFlight } from './seat-registry';
import { type SeatUiHost } from './ui/seat-ui';
/** 校验后的 seat 规格。 */
export interface ValidatedSeatSpec {
    readonly tier: PluginTestTier;
    readonly plugins: ReadonlyArray<{
        readonly name: string;
        readonly tier: PluginTestTier;
        readonly moduleSource: string;
    }>;
    readonly options: Readonly<Record<string, string | number | boolean | readonly string[]>> | undefined;
}
export interface SeatContext {
    readonly root: string;
    readonly brand: PluginTestBrand;
    readonly env: NodeJS.ProcessEnv;
    readonly debug: (line: string) => void;
    /** 整个文件的 settle（跨所有开着的 seat）；ui 等待 Client 时用。 */
    readonly settle: () => Promise<void>;
    /** 挂载 id（整个文件内唯一）；缺省用本模块的计数。 */
    readonly nextMountId?: () => number;
    /** `$.state` 每个地址的版本计数（整个文件共用，CC）；缺省本 seat 自己一份。 */
    readonly stateVersions?: Map<string, number>;
    /** CC 给每个 hooks module 的环境编号（整个文件递增，从 1 起）；缺省用本模块的计数。 */
    readonly nextEnvironmentId?: () => number;
    /** 一个 hooks module 加载的上限（毫秒）；缺省 CC 的 10000。 */
    readonly loadLimitMs?: number;
}
/** 按 CC 的规则校验 `host.open` 的入参；失败抛出 CC 文本（`test(): …` / `test(name, { plugins }): …`）。 */
export declare function validateSeatSpec(spec: KitSeatSpec): ValidatedSeatSpec;
export declare class TestSeat {
    readonly id: number;
    readonly spec: ValidatedSeatSpec;
    readonly context: SeatContext;
    private readonly controller;
    private readonly registry;
    private readonly told;
    private failed;
    private loading;
    private holdingOf;
    private uiHost;
    private tempDir;
    private ended;
    private closing;
    /** 走到注册这一步的 plugin（成败不论），按加载序；CC 给它们各编一个环境号。 */
    private readonly attempted;
    /** `test` 自己的模块走到了注册（扫描没有拒绝）。 */
    private testAttempted;
    /** 已注册的 mod，按注册顺序（卸载时倒序）。 */
    private readonly registered;
    private unregisterCore;
    /** 各模块 realm 的卸载入口（加载器给出时），按 plugin 名；模块卸掉时调用一次。 */
    private readonly realmUnloads;
    constructor(id: number, spec: ValidatedSeatSpec, context: SeatContext);
    /** 加载（只一次）；失败时拒绝为 `${names}: hooks module did not load` 或待发 UI 日志行。 */
    load(register: (on: On) => void, holding: () => number, patterns: readonly string[]): Promise<void>;
    /** 加载结束（无论成败）。 */
    ready(): Promise<void>;
    /** `$.<noun>.<event>(input)`：`classic.*` 走 `./classic.ts`，其余 `registry.dispatch(event, input, { signal })`（无 origin = 引擎）。 */
    call(event: string, input: unknown): Promise<unknown>;
    /** 流式事件（`turn.step`）。 */
    stream(event: string, input: unknown): AsyncGenerator<unknown, unknown>;
    /** 本 seat 的 ui 宿主（`./ui/seat-ui.ts`）。 */
    get ui(): SeatUiHost;
    /** 仍在飞行中的非时钟分发（seat 关闭后恒为 0）。 */
    workInFlight(): WorkInFlight;
    /** 测试 hook 正在执行的数目（kit 传入的 `holding()`，非有限数按 0）。 */
    holding(): number;
    /** 关 seat：释放挂载、拒绝新的分发、中止飞行中的分发、卸载、删临时目录（删目录失败只记 debug：`${messagePrefixOf(brand)}${dir} was not removed: ${err}`）。 */
    close(): Promise<KitSeatEnd>;
    private closeOnce;
    /**
     * 中止 seat（plugin 的生命期随之结束），再倒序注销各 mod 与隐藏核心。先中止：仍挂在生命期上的等待
     * 按中止的理由拒绝，而不是注销的 `Mod … stopped or replaced`。
     */
    private unload;
    /**
     * CC 的环境编号（整个文件递增）：先是 `test` 自己的模块（它最先单独加载），再是被测 plugin 与 inline plugins，
     * 按 tier 由外到内（同 tier 按规格顺序）。走到注册这一步的模块才有号，注册失败的也占一个。
     */
    private numberEnvironments;
    /** 等加载完成（同 CC）：没加载过 →`the engine is used before its load`；加载失败照抛；已关 → `this test has ended`。 */
    loaded(): Promise<void>;
    /** 拒绝表外的调用与没给入参的调用（同 CC）。 */
    private checkedInput;
    private loadAll;
    /** 注册一个 mod 并给它一份基础 `$`；失败记一行（`rethrow` 时交给调用方）。`cap` 中止时注册以它的理由失败。 */
    private registerMod;
    /**
     * 记下模块 realm 的卸载入口：加载器给隔离加载的模块挂上 `unload()`（取消挂着的 realm 计时器，此后 realm 的
     * `setTimeout` / `setInterval` 抛 `${plugin}: ${api}: its environment was unloaded`；API-ALIGNMENT V35）。
     * 没有这个入口的模块（非隔离加载、`test` 自己的模块）卸掉时 realm 照旧。
     */
    private noteRealmUnload;
    /** 卸掉一个模块的 realm（只一次）；失败只记 debug。 */
    private unloadRealm;
    /**
     * 加载 `test` 自己的模块（被测 plugin 与 inline plugins 之后，最内层）；失败时返回它唯一的一行（CC 只报最先的那条）：
     * 扫描拒绝的第一个模式 → register 里抛的错（如同一模式注册两次）→ 造 `$` 时拒绝的第一个模式。
     */
    private loadTestMod;
    /** CC 扫描 `test` 的注册模块（每个模式一行 stub，第 1 行是 `register(on) {`）或造 `$` 时拒绝的第一个模式。 */
    private firstRefusal;
}
//# sourceMappingURL=seat.d.ts.map