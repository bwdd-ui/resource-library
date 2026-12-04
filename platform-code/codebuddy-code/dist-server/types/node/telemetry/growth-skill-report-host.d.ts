import type { Session } from '../../vendor/cbc-core/node/index.js';
/** 成长计划 skill_info 的来源标记，写入事件 source / extra.source。 */
export declare const GROWTH_SKILL_SOURCE_DESKTOP = "workbuddy-desktop";
export declare const GROWTH_SKILL_SOURCE_MINI_PROGRAM = "workbuddy-mp";
export declare const GROWTH_SKILL_SOURCE_APP = "workbuddy-app";
/**
 * 决定这次 Skill 工具调用要不要写入成长计划 skill_info，以及 source 取哪个端。
 *
 * 桌面端仍看 CODEBUDDY_HOST。小程序和 App 的云端会话跑在沙箱里，没有这个宿主标记，
 * 身份在会话透传的 telemetryClientInfo，或沙箱环境变量 CLIENT_INFO_IDE_TYPE /
 * CLIENT_INFO_PLATFORM（后者对应模型请求头里的 ideName）。
 * VS Code、纯 CLI 以及其他云端来源不上报，避免和它们自己的 skill_info 重复。
 */
export declare function resolveGrowthSkillSource(session: Session): string | undefined;
