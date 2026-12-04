import { AgentManager, AgentService, Session } from '../../../vendor/cbc-core/node/index.js';
import { AgentInputItem } from '../../../vendor/cbc-shared/node/index.js';
import { LanguageModel } from '@genie/product';
import { Logger } from '@genie/telemetry';
import { AutoModeProjectInstructionsResolver } from './auto-mode-project-instructions';
import { AutoReviewAssessment } from './auto-review-assessment';
import { AutoReviewPolicyResolver } from './auto-review-policy';
/**
 * Reviews one exact planned action with the auto review models.
 *
 * Aligned with Codex `ext/guardian-reviewer`:
 *  - an attempt is retried only when another one could plausibly succeed — a
 *    malformed answer or a transient provider failure. A valid deny, a
 *    cancellation and an input that does not fit are final;
 *  - the run has only the reviewer's read-only tools: no MCP servers, no
 *    handoffs, no permission prompts.
 * Unlike Codex, a hiccup of one model must not stop an auto mode run:
 *  - every attempt has a deadline of its own, and running out of it fails that
 *    attempt only; the model provider fails a stalled stream sooner;
 *  - each model gets two attempts, then the review moves to the next one, in the
 *    order of {@link resolveAutoReviewModels} that ends with the main
 *    conversation's model. A failure that retrying cannot fix (auth, quota)
 *    moves on at once; a review with a single model makes three attempts.
 */
/** Deadline for one attempt, in ms; the first attempt's also covers the preparation. */
export declare const AUTO_REVIEW_TIMEOUT_MS_DEFAULT = 90000;
/** Environment override, mainly for tests and constrained deployments. */
export declare const AUTO_REVIEW_TIMEOUT_ENV = "CODEBUDDY_AUTO_REVIEW_TIMEOUT_MS";
/** Attempts on each reviewer model before the review moves to the next one. */
export declare const AUTO_REVIEW_ATTEMPTS_PER_MODEL = 2;
/** Attempts when the review has a single model and nowhere to move to. */
export declare const AUTO_REVIEW_SINGLE_MODEL_ATTEMPTS = 3;
/** Model turns per attempt: investigation and the final answer must fit. */
export declare const AUTO_REVIEW_MAX_TURNS = 8;
export type AutoReviewFailureReason = 'timeout' | 'cancelled' | 'parse_failure' | 'input_too_large' | 'model_error' | 'unavailable';
/** A review that produced no verdict. Never a policy decision. */
export declare class AutoReviewError extends Error {
    readonly reason: AutoReviewFailureReason;
    readonly cause?: unknown | undefined;
    constructor(reason: AutoReviewFailureReason, message: string, cause?: unknown | undefined);
}
export interface AutoReviewRequest {
    /** Session whose action is reviewed; defines the readable roots and the model. */
    session: Session;
    /** The complete planned action, exactly as it would run. */
    action: Record<string, unknown>;
    /** An MCP tool's own description: untrusted, shown after the action, left out first. */
    toolDescription?: string;
    signal?: AbortSignal;
    /** User `permissions.deny` rules, so the reviewer catches circumvention. */
    denyRules?: readonly string[];
    /** Whether this session runs behind an OS sandbox. */
    sandboxed: boolean;
    /** Main-conversation history when the action comes from a sub-agent. */
    rootHistory?: readonly AgentInputItem[];
    /** Main conversation when the action comes from a sub-agent: the review falls back to its model last. */
    rootSession?: Session;
}
/** Verdict plus review diagnostics. */
export interface AutoReviewResult {
    assessment: AutoReviewAssessment;
    attempts: number;
    /** Model that gave the verdict. */
    modelId?: string;
}
export declare const AutoReviewClient: unique symbol;
export interface AutoReviewClient {
    /** Review one action. Rejects with {@link AutoReviewError} when no verdict was produced. */
    review(request: AutoReviewRequest): Promise<AutoReviewResult>;
}
export declare class AutoReviewClientImpl implements AutoReviewClient {
    protected readonly agentService: AgentService;
    protected readonly agentManager: AgentManager;
    protected readonly policyResolver: AutoReviewPolicyResolver;
    protected readonly projectInstructions: AutoModeProjectInstructionsResolver;
    protected readonly logger: Logger;
    review(request: AutoReviewRequest): Promise<AutoReviewResult>;
    /** One model run with the reviewer's read-only tools. */
    private runAttempt;
    /**
     * The reviewer models for the caller's session, in the order the review
     * tries them (see {@link resolveAutoReviewModels}). Each resolved id is
     * pinned onto its run, so the input admission is computed for the model
     * that actually answers.
     */
    private resolveModels;
}
/**
 * Low reasoning effort when the reviewer model lists it (Codex `select_review_model`);
 * otherwise nothing is sent and the model keeps its own default.
 */
export declare function reviewerReasoningEffort(model: LanguageModel | undefined): 'low' | undefined;
/**
 * What the model reads when it calls a tool the reviewer does not have: the text
 * Codex returns for it (`core/src/tools/registry.rs`), as a tool result, so the
 * reviewer can still answer in the same run instead of the run ending empty.
 */
export declare function unsupportedCallMessage(args: {
    kind: string;
    toolName: string;
}): string | undefined;
/** Resolve the deadline of one attempt, honouring a valid environment override. */
export declare function resolveAutoReviewTimeoutMs(): number;
/** Retry on the same model only when another attempt could plausibly succeed. */
export declare function isRetryable(error: AutoReviewError): boolean;
/**
 * Classify one attempt's failure. A stopped attempt (caller cancelled, its
 * deadline passed) wins over whatever the model call reported while it was
 * being torn down; then a malformed answer; then a stall the model provider
 * ended, which times the attempt out; then transient provider failures.
 */
export declare function classifyAttemptFailure(err: unknown, deadline: {
    stoppedError(): AutoReviewError | undefined;
}): AutoReviewError;
/**
 * One attempt's deadline, combined with the caller's cancellation.
 * `signal` aborts the model call and the investigation tools; `race` and
 * `sleep` stop waiting the moment either fires, so nothing a hung step does
 * can push the attempt past its deadline.
 */
export declare class ReviewDeadline {
    private readonly parent;
    private readonly controller;
    private readonly timer;
    private readonly onParentAbort;
    readonly signal: AbortSignal;
    constructor(parent: AbortSignal | undefined, timeoutMs: number);
    /** Why the attempt stopped, if it has. */
    stoppedError(): AutoReviewError | undefined;
    throwIfStopped(): void;
    /** Settle with `promise`, or reject as soon as the review stops. */
    race<T>(promise: Promise<T>): Promise<T>;
    sleep(ms: number): Promise<void>;
    dispose(): void;
}
