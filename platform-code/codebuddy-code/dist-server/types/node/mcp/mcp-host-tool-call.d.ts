/** Retired payment permits are never authority; strip legacy hints before the wire. */
export declare function stripLegacyHostToolCallMeta(meta: Record<string, unknown> | null | undefined): Record<string, unknown> | undefined;
