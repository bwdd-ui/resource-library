/**
 * REPL 沙箱的「整工具级 deny」与「不进目录」判据 —— **一份实现，三处共用**：
 * 骨架目录（repl-catalog-source）、发现 API（repl-bridge-broker）、prompt 里的沙箱工具面。
 *
 * 为什么要抽出来：这三处原先各写一份，口径已经漂移 —— broker 用的是字面量字符串比较
 * （大小写敏感、不认 `Tool(*)` 形态、漏掉 MCP deny 规则），而骨架 / AgentManager 用的是
 * `PermissionUtils.matchPermissionRules`。结果是 `READ` 或 `mcp__github__*` 这类规则
 * 骨架里已经隐藏，`describeTool` / `searchTools` 却仍把 schema 交给模型。
 *
 * 口径与 `AgentManager.isToolDisallowed` 严格同源（它就是正常路径上摘工具的那一层）：
 * 名字（含 aliases）两侧统一小写，只有 `rule === '*'`（整工具级 / 通配）才整体隐藏；
 * 带参规则（`Bash(rm:*)`）留给执行期 ToolPermissionService Phase 1，工具必须留在目录里，
 * 否则模型连合法用法都看不到。
 *
 * ── 口径选择（#125667 评审，别当 bug 改回去）────────────────────────────────
 * - `Bash` 与 `Bash(*)` **都**是整工具级（`matchPermissionRules` 把括号里的内容当 rule，
 *   内容为 `*` 即整工具级）→ 一并隐藏。这与 `AgentManager.isToolDisallowed` /
 *   `buildTools` 的 `extractWholeToolRules` 一致。
 * - 裸 `'*'`（不带工具名）**不**隐藏任何工具：它不是任何工具的名字，`matchPermissionRules`
 *   匹配不到它，`AgentManager.isToolDisallowed` 同样不认。发现层此前把裸 `'*'` 当
 *   "全 deny" 是这一处独有的特例，已随本次归一化移除 —— "deny 全部"应写成 `Tool(*)`。
 *
 * ── 具体提示（#169980 跟进）────────────────────────────────────────────────
 * 仅「静默摘掉」对模型不够：searchTools 精确名命中 deny 时要回 denied 通知（规则原文 +
 * 来源标签），调用被拒时要点名工具与规则，骨架目录要列出当前整工具级 deny，避免模型
 * 把模糊相关命中当成「还能用 Write」。
 */
import type { Session } from '../../../vendor/cbc-core/node/index.js';
/**
 * 合并本会话的全部 deny 规则来源，口径与 ToolPermissionService Phase 1 的
 * `allDenyRules = [...mergeRulesFromAllSources(denyRules), ...disallowedTools]` 同源。
 */
export declare function collectSandboxDenyRules(session: Session | undefined | null): string[];
/**
 * 名字（含别名）是否命中**整工具级** deny 规则。
 *
 * MCP 名走 `matchMcpPermissionRules`（精确 `mcp__server__tool` / 通配 `mcp__server__*` /
 * 裸 `mcp__server` / 全通配 `mcp__*` 都认），内置名走 `matchPermissionRules`（大小写不敏感、
 * `Tool(*)` 与裸 `Tool` 都算整工具级）。
 */
export declare function isWholeToolDenied(rules: string[], names: string[], serverKey?: string): boolean;
/** 模型可见的「整工具级 deny」通知：精确 search / describe / 调用失败共用。 */
export interface DeniedToolNotice {
    readonly name: string;
    readonly denied: true;
    /** 命中的规则原文，如 `Write` / `Write(*)` / `mcp__github__*`。 */
    readonly rule: string;
    /** 人/模型可读来源，如 `--disallowedTools Write` 或 `permissions.deny: Write`。 */
    readonly source: string;
    /** 完整提示：点名工具 + 规则来源 + 不要重试同名工具。 */
    readonly message: string;
}
/**
 * 从规则列表里找出命中 `names` 的**整工具级**规则原文（第一条）。
 * 找不到返回 undefined（含：仅带参规则、或名字根本不匹配）。
 */
export declare function findWholeToolDenyRule(rules: string[], names: string[], serverKey?: string): string | undefined;
/**
 * session 上没有、但 catalog 从 settingsManager / CLI runtime 合并进来的规则。
 * 构建期合成会话经常只有这一份。
 */
export interface SupplementalDenyRules {
    readonly cli?: readonly string[];
    readonly settings?: readonly string[];
    /** 参与匹配，但不拿来标来源（来源不明时不要猜成 permissions.deny）。 */
    readonly unlabeled?: readonly string[];
}
/**
 * 把规则标成来源标签。优先认 `--disallowedTools`（session.options 或 CLI runtime），
 * 否则 `permissions.deny`（session 或 settingsManager）；两边都有时并列写出。
 * 哪边都对不上时不把来源猜成 permissions.deny。
 */
export declare function labelDenyRuleSource(session: Session | undefined | null, rule: string, extra?: SupplementalDenyRules): string;
/** 调用 / 发现共用的拒绝正文。 */
export declare function formatWholeToolDeniedMessage(toolName: string, source: string): string;
/** 字符串数组只参与匹配；带来源的对象同时用于标签。 */
export declare function normalizeDenyExtra(extra?: readonly string[] | SupplementalDenyRules): SupplementalDenyRules;
/**
 * 若 `names`（工具名 + 别名）命中整工具级 deny，返回具体通知；否则 undefined。
 * `extra` 是 catalog 从 settingsManager / CLI runtime 合并的、session 上还没有的规则。
 */
export declare function explainWholeToolDenial(session: Session | undefined | null, names: string[], extra?: readonly string[] | SupplementalDenyRules, serverKey?: string): DeniedToolNotice | undefined;
/**
 * 从规则原文里抽出「整工具级」工具名，供骨架提示与目录过滤对照。
 *
 * 裸 `*` 不是任何工具的名字（模块头：不隐藏任何工具），不能进这个列表。
 * 带参规则（`Bash(rm:*)`）也不是整工具级，留给执行期。
 */
export declare function concreteWholeToolDenyNames(rules: readonly string[]): string[];
/**
 * 骨架目录 / REPL description 末尾的短列表：有整工具级 deny 时点名，避免模型按旧习惯去调。
 * 超过 8 个只展示前 8 + 余数。
 */
export declare function formatDeniedToolsCatalogHint(deniedNames: readonly string[]): string;
/**
 * REPL 自己与 defer 机制的两个工具不进目录、也不可发现：
 * REPL 不能自我递归调用；ToolSearch / DeferExecuteTool 在沙箱里被 searchTools / describeTool
 * 取代，暴露它们只会让模型混淆两条调用路径（沙箱里也没有这些全局）。
 */
export declare function isHiddenFromReplCatalog(name: string): boolean;
