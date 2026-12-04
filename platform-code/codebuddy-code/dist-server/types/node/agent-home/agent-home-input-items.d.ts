/**
 * 模型输入项的通用取值：user message 的文本、tool 结果的文本。
 *
 * 频道侧与同事侧（含遗留的房间私信）都要用，所以从 colleague-turn 里搬出来单放——
 * 否则频道收发为了两个纯函数要依赖整个 1:1 模块（跨特性耦合）。
 */
import { type AgentInputItem, type FunctionCallItem, type FunctionCallResultItem, type UserMessageItem } from '../../vendor/cbc-shared/node/index.js';
export declare function userMessageText(item: UserMessageItem): string;
export declare function toolOutputText(item: FunctionCallResultItem): string;
/**
 * 系统投递的入站回执调用（createChannelReceiptItems / createColleagueReceiptItems 合成，
 * 带 providerData.manual）。模型自己写出的 action=incoming 调用没有这个标记：它会被拒绝，
 * 不算投递，判重与模型投影都不能把它当成真来信。
 */
export declare function isDeliveredIncomingReceiptCall(item: AgentInputItem): item is FunctionCallItem;
/**
 * 发给模型的副本里，把入站回执（assistant 侧 incoming 调用 + 结果）换成一条 user 侧的系统回执。
 *
 * 回执落盘与 UI 仍是工具形态；但模型看到的若是「我调过 SpeakInChannel/MessageColleague(action=incoming)」，
 * 它就分不清哪些是系统投递、哪些是自己写的，会在回合末尾照抄信封、预测下一条来信（伪造来信反复被拒）。
 * 换成 user 侧后，模型自己的回合里不再出现可模仿的 incoming 调用。
 */
export declare function projectIncomingReceiptsForModel(items: AgentInputItem[]): AgentInputItem[];
