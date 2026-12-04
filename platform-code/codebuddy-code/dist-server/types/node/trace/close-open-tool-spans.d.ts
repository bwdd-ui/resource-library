interface ToolTraceSession {
    _toolSpans?: Map<string, {
        markAsFailed?: (error: Error) => void;
    }>;
    _galileoViewSpanContexts?: Map<string, {
        executeSpan?: {
            markAsFailed?: (error: Error) => void;
        };
        toolCallSpan?: {
            markAsFailed?: (error: Error) => void;
        };
        stepSpan?: {
            markAsFailed?: (error: Error) => void;
        };
    }>;
}
export declare function closeOpenToolSpansForCall(session: ToolTraceSession | undefined | null, callId: string | undefined, error?: unknown): void;
export {};
