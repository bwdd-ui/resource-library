/** 序列化并（按策略）加密一条旧格式 trace，返回落盘字节。 */
export declare function encodeTraceFileBytes(traceId: string, data: unknown): Buffer;
/** 编码（按策略加密）一份外置载荷，返回落盘字节。 */
export declare function encodeTracePayloadBytes(hash: string, payload: string): Buffer;
/** 解码一份外置载荷字节；明文策略下同样按 JSON 文本解析。 */
export declare function decodeTracePayloadBytes(hash: string, bytes: Buffer): string;
/** 把单条 JSONL record 编码为一行（末尾包含换行符）。 */
export declare function encodeTraceJsonlLine(traceId: string, record: unknown): string;
/** 解码单条 JSONL 行；空行由调用方忽略。 */
export declare function decodeTraceJsonlLine<T = unknown>(traceId: string, line: string): T;
/** 读取旧格式整文件 trace。 */
export declare function readTraceFile<T = unknown>(filePath: string): Promise<T>;
/**
 * Remove only a crash-torn final line before appending more records. Without
 * this repair, new bytes would join the partial JSON/base64 token and make all
 * later records unreadable. Complete lines, including corrupt ones, are kept so
 * readers still surface integrity/decryption failures.
 */
export declare function prepareTraceJsonlAppend(filePath: string): Promise<void>;
/** 流式 replay JSONL，避免先把整个文件读成一个大字符串。 */
export declare function readTraceJsonl<T = unknown>(filePath: string): Promise<T[]>;
/**
 * 仅保留最后一个匹配 record。listTraces 用它读取 footer，不构造 spans 数组。
 */
export declare function readTraceJsonlLast<T = unknown>(filePath: string, predicate: (record: T) => boolean): Promise<T | undefined>;
/**
 * Same result as {@link readTraceJsonlLast}, but first decodes only the file
 * tail: completed traces end with their footer, so listing no longer streams
 * every span payload. Falls back to the full scan when the tail has no match
 * or cannot be decoded.
 */
export declare function readTraceJsonlFooter<T = unknown>(filePath: string, predicate: (record: T) => boolean): Promise<T | undefined>;
