import { AgentRunInterceptor, AgentRunInterceptorPriority, AgentRunRequest } from '../../vendor/cbc-core/node/index.js';
import { PromptManager } from '@genie/prompts';
import { Logger } from '@genie/telemetry';
/**
 * TeamContextInterceptor injects the team-lead prompt into main agent sessions
 * in a team (formal or auto), listing current teammates and how to communicate
 * with them via SendMessage. Teammate sessions are handled by
 * {@link TeammateContextInterceptor}.
 *
 * Priority 1175: runs after SystemReminderContext (1200) and before MemoryContext (1150),
 * so the team prompt is injected alongside other system reminders.
 */
export declare class TeamContextInterceptor implements AgentRunInterceptor {
    priority: AgentRunInterceptorPriority;
    protected readonly promptManager: PromptManager;
    protected readonly logger: Logger;
    intercept(request: AgentRunRequest): Promise<void>;
    /**
     * Inject a prompt for the main agent (team-lead) when in a team (formal or auto).
     * Uses the `team-lead-prompt` template which includes teammate listing,
     * communication rules, worker prompt writing guides, and task workflow.
     */
    private injectTeamLeadPrompt;
    /**
     * Decide whether to (re-)inject the team system reminder this turn.
     *
     * Returns true when any of the following holds:
     *   - First user message in the session
     *   - Resumed session (history not yet replayed)
     *   - The marker text is missing from history (e.g. context was compacted)
     *   - The current roster differs from the last roster we injected
     *     (so newly-spawned teammates show up without waiting for compaction)
     */
    private shouldInjectTeamPrompt;
    private recordInjectedRoster;
}
/**
 * TeammateContextInterceptor injects the `team-sys-prompt` reminder into
 * teammate sessions (session.meta.teamContext).
 *
 * The reminder goes onto the last user message of the admitted batch before
 * History persists it, so the transcript on disk holds exactly what the model
 * saw. Each wake rebuilds the teammate session from that transcript; a reminder
 * that lived only in memory would vanish from an earlier message and change
 * the request prefix, which drops the Responses `previous_response_id` chain
 * and re-writes the whole prompt cache.
 *
 * It re-injects only when the rendered reminder differs from the latest one
 * still visible to the model (roster change, or compaction removed it), and
 * never edits a message already in history.
 */
export declare class TeammateContextInterceptor implements AgentRunInterceptor {
    priority: AgentRunInterceptorPriority;
    protected readonly promptManager: PromptManager;
    protected readonly logger: Logger;
    intercept(request: AgentRunRequest): Promise<void>;
    private renderTeammatePrompt;
    /** The reminder text exactly as addSystemReminder would store it. */
    private storedReminderText;
    /**
     * The latest team-context reminder in the part of history the model will
     * see this turn — `/clear` and compaction drop everything before their boundary.
     */
    private latestVisibleTeamContext;
}
