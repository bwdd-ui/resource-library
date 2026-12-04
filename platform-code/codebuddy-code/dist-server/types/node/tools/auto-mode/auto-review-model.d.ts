import { AgentManager, Session } from '../../../vendor/cbc-core/node/index.js';
import { LanguageModel } from '@genie/product';
/** The model a review runs on. */
export interface ReviewerModel {
    model?: LanguageModel;
    /** Model id pinned onto the run so admission and execution use the same model. */
    modelId?: string;
    /** The run must use exactly this model instead of falling back to the agent's own. */
    strict?: boolean;
}
/**
 * The models an auto review moves through, in order, each listed once:
 *  1. a model the user picked for the reviewer — `CODEBUDDY_CODE_SUBAGENT_MODEL`
 *     or `subagents.agents.autoModeClassifier.model`;
 *  2. the shipped default (`lite`) when it resolves to a model the user chose:
 *     the user picked their `lite` model — `CODEBUDDY_SMALL_FAST_MODEL` or
 *     `variantModels.lite` — or the session runs a custom or enterprise model,
 *     which `lite` resolves to;
 *  3. the newest enabled DeepSeek Flash of the product catalog, as the security
 *     reviewer picks it, followed by the shipped default;
 *  4. otherwise the shipped default.
 * The main conversation's model comes last: the model the conversation itself
 * runs on, when a strict run can use it. `mainSession` is that conversation when
 * the reviewed action comes from a sub-agent.
 */
export declare function resolveAutoReviewModels(agentManager: AgentManager, session: Session, mainSession?: Session): Promise<ReviewerModel[]>;
