import { type InterruptionService as InterruptionServiceInterface } from '../../../vendor/cbc-core/node/index.js';
import { Logger } from '@genie/telemetry';
import { SettingsManager } from '../../settings';
import { AutoModeAvailability, AutoModePermissionRequest, AutoModePermissionService, AutoModeReviewResult, SessionLike } from './auto-mode-protocol';
import { AutoReviewActivity } from './auto-review-activity';
import { AutoReviewClient } from './auto-review-client';
import { AutoReviewTracker } from './auto-review-tracker';
/**
 * Auto mode's single approver.
 *
 * The service owns the reviewer call and the per-turn breaker. Hosts ask about
 * one exact action and act on the verdict; they never see the reviewer's
 * prompts or rules.
 */
export declare class AutoModePermissionServiceImpl implements AutoModePermissionService {
    protected readonly settingsManager: SettingsManager;
    protected readonly client: AutoReviewClient;
    protected readonly tracker: AutoReviewTracker;
    protected readonly activity?: AutoReviewActivity;
    protected readonly interruptionService?: InterruptionServiceInterface;
    protected readonly logger: Logger;
    /** Run-ending messages from reviews made during a tool call, by turn. */
    private readonly pendingInterrupts;
    /** Breaker keys of sub-agents, by the user's turn and then by sub-agent session. */
    private readonly subAgentTurns;
    isAutoModeAvailable(): Promise<AutoModeAvailability>;
    isSettingsAutoGrantAllowed(): Promise<boolean>;
    review(request: AutoModePermissionRequest): Promise<AutoModeReviewResult>;
    /** A review that produced no verdict. Not a policy denial: it does not feed the breaker. */
    private noVerdict;
    /** Keep a denial for `/approve`: the main conversation's own (Codex: the thread's). */
    private recordDenial;
    takePendingInterrupt(session: SessionLike): string | undefined;
    /**
     * Turn identity for the breaker. The main conversation counts per user turn
     * (its admitted request owner), so nothing accumulates across turns; a
     * sub-agent counts its own denials within that turn (Codex: per thread), so
     * its breaker ends only its run and leaves the main conversation's count
     * alone. A session without an owner (a one-shot run) is its own turn.
     */
    private turnKey;
    /**
     * What the user has said or approved in this conversation (and said in its
     * main conversation), as the reviewer reads it.
     */
    private authorizationEvidence;
    /**
     * The main conversation, when the reviewed action comes from a sub-agent:
     * the query's root session where the run has one, otherwise the session
     * that started the sub-agent (a background agent runs outside the query).
     */
    private mainConversation;
}
