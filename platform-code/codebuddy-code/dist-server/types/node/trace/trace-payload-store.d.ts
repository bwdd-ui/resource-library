/** 低于该字符数的载荷保持内联，避免小 payload 的间接成本与可读性损失。 */
export declare const TRACE_PAYLOAD_EXTERNALIZE_MIN_LENGTH = 4096;
export declare function isTracePayloadRef(value: unknown): value is string;
export declare function parseTracePayloadRef(ref: string): {
    hash: string;
    length: number;
} | undefined;
/**
 * 把单个大载荷写入 payloadsDir（若同 hash 已存在则只续约 mtime），返回引用串。
 * 任何落盘失败都抛给调用方，由调用方决定回退内联。
 */
export declare function externalizeTracePayload(payloadsDir: string, value: string): Promise<string>;
/** 解引用：读取并解密载荷内容；失败时返回占位串，保证详情页仍可渲染。 */
export declare function resolveTracePayloadRef(payloadsDir: string, ref: string): Promise<string>;
interface PayloadCarrier {
    toolInput?: string;
    toolOutput?: string;
}
/**
 * 外置化 span 记录中的大载荷。返回浅拷贝（不改原对象）；未外置化任何字段时
 * 返回原对象本身。失败字段回退内联。
 */
export declare function externalizeSpanPayloads<T extends PayloadCarrier>(payloadsDir: string, span: T, onError?: (err: unknown) => void): Promise<T>;
/** 批量解引用 span 列表中的载荷引用（按 hash 去重读取）。 */
export declare function resolveSpanPayloadRefs<T extends PayloadCarrier>(payloadsDir: string, spans: T[]): Promise<T[]>;
export {};
