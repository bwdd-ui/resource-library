export declare const META_TURN_USAGE = "codebuddy.ai/turnUsage";
/** Reported billing tokens, never current context occupancy or a price estimate. */
export interface TurnTokenUsage {
    input_tokens: number;
    output_tokens: number;
    cache_read_input_tokens: number;
    cache_creation_input_tokens: number;
}
export interface TurnUsageStage {
    id: string;
    source: 'model' | 'tool';
    messageId?: string;
    model?: string;
    tool?: string;
    usage: TurnTokenUsage;
    credits?: number;
}
export interface TurnUsageTotal {
    usage: TurnTokenUsage;
    credits?: number;
    creditStatus: 'known' | 'partial' | 'unknown';
}
/** Stage and total are snapshots; only delta may be added, and only once. */
export interface TurnUsageSnapshot {
    version: 1;
    scope: 'turn';
    kind: 'stage' | 'snapshot';
    requestId: string;
    stage?: TurnUsageStage;
    delta?: {
        usage: TurnTokenUsage;
        credits?: number;
    };
    total: TurnUsageTotal;
    stages?: TurnUsageStage[];
}
export interface StreamJsonTurnUsageMessage {
    type: 'system';
    subtype: 'usage_update';
    uuid: string;
    session_id: string;
    _requestId: string;
    _messageId?: string;
    _meta: Record<string, unknown> & {
        [META_TURN_USAGE]: TurnUsageSnapshot;
    };
}
