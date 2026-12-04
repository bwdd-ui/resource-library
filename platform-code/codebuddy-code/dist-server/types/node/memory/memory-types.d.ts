/**
 * 记忆类型与提示词片段
 *
 * 记忆只收四种类型，记录无法从当前项目状态中推导出的上下文。
 * 代码结构、架构、git 历史和文件布局可以直接读项目得到（grep/git/CODEBUDDY.md），
 * 不作为记忆保存。
 */
export declare const MEMORY_SEMANTIC_TYPES: readonly ["user", "feedback", "project", "reference"];
export type MemorySemanticType = (typeof MEMORY_SEMANTIC_TYPES)[number];
/**
 * 解析 frontmatter 中的记忆类型
 */
export declare function parseMemorySemanticType(raw: unknown): MemorySemanticType | undefined;
/**
 * `## Four kinds of memory` — 个人模式（单目录）
 */
export declare const TYPES_SECTION_INDIVIDUAL: readonly string[];
/**
 * `## Before saving a memory`
 *
 * 敏感信息约束单独成节、放在保存流程之前：记忆会随每轮上下文外发，也可能随日志离开本机，
 * 独立成节比埋在普通列表里更容易被模型严格执行。
 * 采用短句、祈使句，只讲动作。
 */
export declare const BEFORE_SAVING_SECTION: readonly string[];
/**
 * `## Leave these out`
 *
 * 函数而非常量：resolveInstructionBaseName() 读取 customization.json snapshot，
 * 模块级常量会在 import 时固化值，定制版场景下可能拿到错误的 baseName。
 */
export declare function getWhatNotToSaveSection(): readonly string[];
/**
 * 记忆过时提醒：记忆只代表写下当时的情况，用之前先对照现状
 */
export declare const MEMORY_DRIFT_CAVEAT = "- A memory describes the moment it was written and may have changed since. Before you answer or decide based on memory alone, confirm it against the current files or resources. When memory and what you see now disagree, go with what you see and fix or delete the outdated memory.";
/**
 * `## Reading memory`
 */
export declare const WHEN_TO_ACCESS_SECTION: readonly string[];
/**
 * `## Checking before you recommend`
 *
 * 记忆里提到的文件、函数、配置项只说明写记忆时存在，引用前先核实。
 */
export declare const TRUSTING_RECALL_SECTION: readonly string[];
/**
 * Frontmatter 格式示例
 */
export declare const MEMORY_FRONTMATTER_EXAMPLE: readonly string[];
/**
 * MEMORY.md 入口名称和限制
 */
export declare const ENTRYPOINT_NAME = "MEMORY.md";
export declare const MAX_ENTRYPOINT_LINES = 200;
export declare const MAX_ENTRYPOINT_BYTES = 40000;
