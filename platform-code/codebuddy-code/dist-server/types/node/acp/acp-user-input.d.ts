import type { AgentInputItem } from '../../vendor/cbc-shared/node/index.js';
import type { PromptRequest } from './acp-protocol';
/**
 * ACP 用户输入的唯一规范化入口（#140576）。
 *
 * `session/prompt`（新一轮）与 `session/steer`（插入当前一轮）的用户输入必须得到同构的
 * `UserMessageItem`：图片转 `input_image` 并补 `<image_local_path>`，resource / resource_link
 * 展开为上下文与链接文本，command:// 链接保留 chip 关联。两条路径只在「插入会话的时机」上不同，
 * 内容处理不允许各写一份。
 */
export declare function acpPromptToUserInputItems(request: Pick<PromptRequest, 'sessionId' | 'prompt'> & {
    _meta?: PromptRequest['_meta'];
}): AgentInputItem[];
/** 敏感信息审查的检测文本：只取用户可见文本，去掉宿主拼装的 `<user_query>` 外壳。 */
export declare function acpPromptInspectionContent(prompt: PromptRequest['prompt'] | undefined): string;
