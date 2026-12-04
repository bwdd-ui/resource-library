/** Host-supplied model payload owned by one turn, never persisted on Session/history. */
export interface TurnModelRequestMetadata {
    readonly customPassthroughHeaders?: Readonly<Record<string, string>>;
    readonly extraFieldsMeta?: Readonly<Record<string, unknown>>;
}
/** Snapshot once at admission so late work cannot observe caller mutations. */
export declare function snapshotTurnModelRequestMetadata(metadata: TurnModelRequestMetadata): TurnModelRequestMetadata;
//# sourceMappingURL=turn-model-request-metadata.d.ts.map