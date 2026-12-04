import type { AgentInputItem } from '../../vendor/cbc-shared/node/index.js';
/** 标题来源：第一条长度达标的真实用户输入；展开后的命令按用户原文计。 */
export declare function resolveSessionTitleInput(history: AgentInputItem[], minLength: number): string | undefined;
