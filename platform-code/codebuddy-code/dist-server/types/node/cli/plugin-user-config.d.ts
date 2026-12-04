import type { Mods } from '../../vendor/cbc-plugins/node/index.js';
/** 将创作端的默认值物化为可分发的配置声明，拒绝无法用于配置标识符的键。 */
export declare function userConfigFromDefaults(values: Readonly<Record<string, unknown>>): Record<string, Mods.UserConfigField>;
