import { type Session } from '../../vendor/cbc-core/node/index.js';
/** Galileo 视图中 model_request span 的展示名。 */
export declare const GALILEO_VIEW_MODEL_REQUEST_NAME = "CLI \u7F51\u7EDC\u8BF7\u6C42";
/** Galileo 视图中 model_stream span 的展示名。 */
export declare const GALILEO_VIEW_MODEL_STREAM_NAME = "CLI \u6D41\u5F0F\u8F93\u51FA";
type StepBaseSession = Pick<Session, 'id' | 'history' | 'agentPurpose' | 'modelStepSeq' | '_galileoViewStepBase'>;
/**
 * 在本轮 trace 开始时记下 `modelStepSeq` 基线。
 *
 * Galileo 视图的 step 编号 = 模型调用的 `stepSeq` - 基线，所以同一次模型响应里的
 * 并行 tool call、以及这次模型调用自身的 request/stream span 拿到的是同一个编号。
 * `modelStepSeq` 只由主循环模型调用推进，辅助调用不会让编号漂移。
 */
export declare function markGalileoViewStepBase(session: StepBaseSession): void;
/** 本轮内的 step 编号（从 1 开始）；基线或 seq 缺失时返回 undefined，由调用方决定回退。 */
export declare function resolveGalileoViewStep(session: Pick<Session, '_galileoViewStepBase'> | undefined, stepSeq: number | undefined): number | undefined;
/** 零前缀格式化，保证 Galileo 按名称字典序排列时自然有序（step-01 < step-02 < ... < step-10）。 */
export declare function formatGalileoViewStep(step: number): string;
export interface GalileoViewModelSpanNaming {
    name: string;
    attributes: Record<string, string | number>;
}
/**
 * 视图模式下给主循环模型调用的 span 改用「展示名 + step-NN」，并保留原名到
 * `span.origin_name`，便于按原名检索。视图关闭或拿不到 step（辅助调用）时保持原名。
 */
export declare function resolveGalileoViewModelSpanNaming(originName: string, displayName: string, step: number | undefined): GalileoViewModelSpanNaming;
export {};
