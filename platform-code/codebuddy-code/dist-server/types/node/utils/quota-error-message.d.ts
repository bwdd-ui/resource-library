export interface QuotaExceedFacts {
    subject?: string;
    consumed?: number;
    limit?: number;
    cycleStart?: string;
    cycleEnd?: string;
    departmentName?: string;
}
/**
 * 英文界面不展示服务端中文句子。有 quotaExceed 时填数值；否则按业务码给英文短句。
 * 中文界面返回 undefined，调用方继续用服务端原文。
 */
export declare function localizeQuotaErrorMessage(message: string | undefined, language: unknown, extra?: {
    code?: number;
    quotaExceed?: QuotaExceedFacts;
}): string | undefined;
export declare function readQuotaExceedFacts(error: unknown): {
    code?: number;
    quotaExceed?: QuotaExceedFacts;
};
