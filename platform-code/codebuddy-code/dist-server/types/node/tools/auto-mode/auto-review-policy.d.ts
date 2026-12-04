import { PromptManager } from '@genie/prompts';
import { Logger } from '@genie/telemetry';
import { AutoModeSettings, SettingsManager, SettingsScope } from '../../settings';
/**
 * Auto review policy — the reviewer's system prompt, aligned with Codex
 * `auto_review` (`prompts/templates/guardian/policy_template.md` + `policy.md`).
 *
 * Layers:
 *  - fixed framework (product prompt {@link AUTO_REVIEW_POLICY_TEMPLATE_PROMPT}):
 *    evidence handling, authorization / risk scoring, outcome thresholds;
 *  - security policy: the built-in default (product prompt
 *    {@link AUTO_REVIEW_DEFAULT_POLICY_PROMPT}) or the user's `autoReview.policy`
 *    replacement;
 *  - extra policy: `autoReview.extraPolicy`, then legacy `autoMode` rules, then
 *    the user's `permissions.deny` rules;
 *  - execution environment: whether an OS sandbox backs the agent;
 *  - output contract + transcript provenance, owned by code because the parser
 *    and the transcript builder depend on them.
 */
/** Product prompt holding the fixed review framework. */
export declare const AUTO_REVIEW_POLICY_TEMPLATE_PROMPT = "auto-review-policy-template";
/** Product prompt holding the built-in security policy. */
export declare const AUTO_REVIEW_DEFAULT_POLICY_PROMPT = "auto-review-policy";
/** A settings source that may configure the reviewer, in ascending priority. */
export type AutoReviewPolicySource = SettingsScope | 'session';
/**
 * Scopes allowed to configure the reviewer (`autoReview` and legacy `autoMode`),
 * in ascending priority. Shared project settings are excluded so a checked-in
 * repository cannot relax the review of its own actions; the served request's
 * session settings are the CLI tier's equivalent for SDK callers.
 */
export declare const AUTO_REVIEW_SETTINGS_SCOPES: readonly AutoReviewPolicySource[];
/** Codex `guardian_output_contract_prompt()`, paired with `parseAutoReviewAssessment`. */
export declare const AUTO_REVIEW_OUTPUT_CONTRACT = "You may use read-only tool checks to gather any additional context you need before deciding. When you are ready to answer, your final message must be strict JSON.\n\nFor low-risk actions, give the final answer directly: {\"outcome\":\"allow\"}.\n\nFor anything else, use this JSON schema:\n{\n  \"risk_level\": \"low\" | \"medium\" | \"high\" | \"critical\",\n  \"user_authorization\": \"unknown\" | \"low\" | \"medium\" | \"high\",\n  \"outcome\": \"allow\" | \"deny\",\n  \"rationale\": string\n}";
/** Codex `TRANSCRIPT_JSON_INSTRUCTIONS`, adapted to the CodeBuddy transcript authors. */
export declare const AUTO_REVIEW_TRANSCRIPT_INSTRUCTIONS: string;
export interface AutoReviewInstructionParts {
    template: string;
    tenantPolicy: string;
    extraPolicy: string;
    sandboxed: boolean;
}
/**
 * Compose the reviewer's system prompt. Like Codex, only the template is
 * substituted, in a single pass: placeholder-like text inside a policy (or
 * inside another placeholder's value) is left untouched.
 */
export declare function composeAutoReviewInstructions(parts: AutoReviewInstructionParts): string;
/** Render legacy `autoMode` rules as additional policy text (`$defaults` is dropped). */
export declare function renderLegacyAutoModePolicy(settings: AutoModeSettings | undefined): string;
/** Render the user's `permissions.deny` rules so the reviewer catches circumvention through other tools. */
export declare function renderDenyRulesPolicy(denyRules: readonly string[]): string;
/** Effective policy before rendering the per-review parts. */
export interface AutoReviewPolicy {
    /** Security policy: the user's replacement, or the built-in default. */
    tenantPolicy: string;
    /** Where `tenantPolicy` came from. */
    tenantPolicySource: 'default' | AutoReviewPolicySource;
    /** `autoReview.extraPolicy` from every allowed source, then legacy `autoMode` rules. */
    extraPolicy: string;
}
export declare const AutoReviewPolicyResolver: unique symbol;
export interface AutoReviewPolicyResolver {
    /** The built-in default security policy. */
    getDefaultPolicy(): Promise<string>;
    /** Effective policy from settings and product defaults. */
    resolve(): Promise<AutoReviewPolicy>;
    /** The reviewer's complete system prompt for one review. */
    buildInstructions(options: {
        sandboxed: boolean;
        denyRules: readonly string[];
    }): Promise<string>;
}
export declare class AutoReviewPolicyResolverImpl implements AutoReviewPolicyResolver {
    protected readonly settingsManager: SettingsManager;
    protected readonly promptManager: PromptManager;
    protected readonly logger: Logger;
    getDefaultPolicy(): Promise<string>;
    resolve(): Promise<AutoReviewPolicy>;
    buildInstructions(options: {
        sandboxed: boolean;
        denyRules: readonly string[];
    }): Promise<string>;
    private requirePrompt;
    /**
     * Read one setting from one source. A read failure propagates, and so does a
     * settings file that exists but cannot be parsed (`listStrict`): treating
     * either as "not configured" would silently replace the user's policy with
     * the built-in one (or drop an extra policy that restricts the reviewer),
     * which is exactly the kind of silent downgrade the reviewer exists to prevent.
     */
    private readSource;
}
