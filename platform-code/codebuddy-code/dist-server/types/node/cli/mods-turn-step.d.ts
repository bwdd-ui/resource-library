import type { Model } from '@openai/agents-core';
export { beginModsTurn, endModsTurn, startModsTurn, takeModsTurnUsage } from './mods-turn-cursor';
export interface ModsTurnStepContext {
    readonly session: {
        readonly id: string;
        readonly meta?: {
            readonly parentSessionId?: string;
        };
    };
    readonly model: string;
    /** The host's Model for another id, for `next({ ...e, model })`; its own requests raise no `turn.step`. */
    readonly resolve?: (model: string) => Promise<Model>;
}
/** 给每次模型请求套上 `turn.step`。 */
export declare function withModsTurnStep(model: Model, context: ModsTurnStepContext): Model;
