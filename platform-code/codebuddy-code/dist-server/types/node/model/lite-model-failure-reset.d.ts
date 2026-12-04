import { AgentManager, type Session } from '../../vendor/cbc-core/node/index.js';
import type { LanguageModel } from '@genie/product';
import type { Logger } from '@genie/telemetry';
import type { Model } from '@openai/agents-core';
import { type SettingsManager } from '../settings/settings-protocol';
/** The USER Lite override a request was routed to, and the default it would reset to. */
export interface UserLiteSelection {
    /** Raw `variantModels.lite` value, compared under the settings lock before clearing it. */
    configured: string;
    /** Runtime model id the request was sent to. */
    modelId: string;
    defaultModel: LanguageModel;
}
/** A reset Lite model of one Session and the default its requests now go to. */
export interface LiteRedirect {
    /** The `variantModels.lite` value that was cleared. */
    configured: string;
    defaultModelId: string;
}
export interface LiteModelFallbackDeps {
    agentManager: AgentManager;
    settingsManager: SettingsManager;
    logger: Logger;
    /**
     * Failed Lite model -> default, per Session. A run that already picked the failed model
     * (e.g. a multi-turn Explore task) sends its later requests straight to the default.
     */
    redirects: WeakMap<Session, Map<string, LiteRedirect>>;
    /** Builds the provider request chain for another model id (the default after a reset). */
    createModel: (modelId: string) => Promise<Model>;
}
/**
 * Whether `requestModelId` was selected through a built-in agent's `lite`
 * declaration and resolves to the user's own USER-scope Lite override.
 * Only such a request can clear that override. Project, env and inherited
 * Lite, Web UI sessions and main-conversation calls are left alone.
 */
export declare function resolveUserLiteSelection(requestModelId: string, purpose: string | undefined, session: Session, agentManager: AgentManager): Promise<UserLiteSelection | undefined>;
/**
 * Lite failure policy (#159950): when a request routed to the user's own Lite
 * model fails with any error, retry it once on that model. If it fails again,
 * reset Lite to the default and send the request once more on the default model.
 * Missing login and cancellation are not model failures. A stream that already
 * produced output is never replayed.
 */
export declare function withLiteModelFallback(model: Model, modelId: string, session: Session, deps: LiteModelFallbackDeps): Model;
