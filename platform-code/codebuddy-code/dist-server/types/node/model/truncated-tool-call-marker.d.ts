import type { Model, ModelResponse } from '@openai/agents-core';
/**
 * Marks the function calls of a reply that stopped at the output token limit whose arguments
 * do not parse. Empty arguments are left alone: the SDK runs them as `{}`.
 */
export declare function markTruncatedToolCalls(output: ModelResponse['output']): void;
/**
 * Chat Completions reports the output limit as `finish_reason=length`; the arguments of a call it
 * cut off are an unfinished prefix. Marked calls fail to parse and are returned to the model
 * instead of being repaired and run. Responses API replies that hit the limit already end the turn
 * with an error before any tool runs, so only Chat Completions needs this.
 */
export declare function withTruncatedToolCallMarker(model: Model): Model;
