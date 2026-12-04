import { AsyncLocalStorage } from 'node:async_hooks';
import { type MainInteractionType, type ModelCallAgentType, type ModelCallCompaction, type ModelCallContextWindow, type Session } from '../../vendor/cbc-core/node/index.js';
import type { Model } from '@openai/agents-core';
import { type HarnessStep } from './harness-metadata';
import type { ResponsesUpstream } from './responses-wire';
export interface ModelMessageCorrelation {
    messageId: string;
    conversationRequestId?: string;
    /** Agent-loop step of this call (`providerData.stepSeq`); auxiliary calls repeat the latest step. */
    stepSeq: number;
    /** Galileo 视图 step 编号（本轮从 1 开始）；仅主循环调用且本轮已记录基线时有值，不写入历史。 */
    galileoViewStep?: number;
    purpose?: string;
    interactionType?: MainInteractionType;
    agentType: ModelCallAgentType;
    agentLoop: boolean;
    /** This call's place in its request's agent-loop chain; absent for auxiliary calls. */
    harnessStep?: HarnessStep;
    /** Compaction lineage for the gateway headers and `chat_message_send`; not stamped onto history. */
    compaction: ModelCallCompaction;
    /** Context window ids for `extra_vars`; not stamped onto history. */
    contextWindow?: ModelCallContextWindow;
    /** Model ID at the HTTP request boundary, including failures before the first token. */
    requestModelId?: string;
    attemptNo?: number;
    attemptStartedAt?: number;
    attemptOpen?: boolean;
    firstTokenAt?: number;
    finishReason?: string;
    abortSignal?: AbortSignal;
    observer?: ModelCallAttemptObserver;
    /** Responses API upstream facts, filled by the HTTP adapter once headers arrive; stamped onto output items. */
    upstream?: ResponsesUpstream;
    /** Attempts before the current one, in order; filled by `completeRetriedModelAttempt`. */
    retriedAttempts?: RetriedModelAttempt[];
    /**
     * Armed by `withPersistentReconnect` for a native TUI main-loop call. The HTTP adapter
     * then hands a pre-header connection failure back to that wrapper instead of turning it
     * into a terminal 502, so the wrapper can issue a fresh SDK request.
     */
    persistentReconnect?: PersistentReconnectState;
    /**
     * Set by `withLiteModelFallback` when this call runs on the user's own Lite model.
     * That wrapper owns the retry, so the HTTP adapter sends each attempt only once.
     */
    liteFallback?: boolean;
}
export interface PersistentReconnectState {
    /** Connection attempts retried so far across fresh SDK requests. */
    attempts: number;
    /** Pre-header failure handed to the outer retry owner without an in-request resend. */
    exhausted?: {
        error: unknown;
    };
}
/** One provider attempt of a model call that failed and was retried. */
export interface RetriedModelAttempt {
    attemptNo: number;
    startedAt: number;
    firstTokenAt?: number;
    endedAt: number;
    /** Never headers, request config or response bodies. */
    error: {
        message: string;
        code?: string;
        status?: number;
    };
}
export interface ModelCallAttemptCompletion {
    correlation: ModelMessageCorrelation;
    response?: unknown;
    error?: unknown;
    /** Present only at the model call boundary, not on attempts that will be retried. */
    terminal?: boolean;
}
export type ModelCallAttemptObserver = (completion: ModelCallAttemptCompletion) => void;
/** The HTTP adapter and model events share one request-local snapshot. */
export declare const modelMessageCorrelation: AsyncLocalStorage<ModelMessageCorrelation>;
/** Preserve request-local model attribution across the SDK error stream without changing the error. */
export declare function getFailedModelRequestModel(error: unknown, sessionId: string): string | undefined;
export declare function withModelMessageCorrelation(model: Model, session: Session, observer?: ModelCallAttemptObserver, persistWindow?: (correlation: ModelMessageCorrelation) => Promise<void>): Model;
/** Closes one visible provider retry attempt; the wrapper will close the final attempt. */
export declare function completeRetriedModelAttempt(error: unknown): void;
/** Starts the next real provider request after retry backoff has completed. */
export declare function startRetriedModelAttempt(): void;
