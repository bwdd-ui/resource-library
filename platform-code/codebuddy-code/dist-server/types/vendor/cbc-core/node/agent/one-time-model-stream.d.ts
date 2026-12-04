import type { RunStreamEvent } from '../../../cbc-shared/node/index.js';
/** 同时消费文本与计费事件；同一模型响应的多次用量快照只结算最后一个有效值。 */
export declare function readOneTimeModelText(events: AsyncIterable<RunStreamEvent>, onModelCall: (call: {
    credit?: number;
}) => void): Promise<string>;
//# sourceMappingURL=one-time-model-stream.d.ts.map