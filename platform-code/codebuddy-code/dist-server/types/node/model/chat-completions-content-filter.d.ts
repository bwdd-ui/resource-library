/**
 * Chat Completions `finish_reason=content_filter` with no model output: keep the provider's
 * empty response instead of the refusal the SDK synthesizes for it (#167310).
 *
 * Since 0.20 `@openai/agents-openai` turns such a response into a refusal message
 * ("Response withheld by the provider's content filter."), which agents-core then throws as
 * `ModelRefusalError`. The host already owns content_filter: it reads the raw finish_reason,
 * maps the turn to ACP `refusal`, and replaces the filtered round with a localized notice
 * (`SessionManager.handleContentFilteredResponse`). This wrapper restores the provider output
 * the host expects; it previously lived in the SDK patch as item K.
 *
 * The synthesized refusal is recognized by provenance, not by its text: content_filter was the
 * finish reason and the provider sent no refusal of its own. A provider-sent refusal is left as
 * is (0.20 upstream semantics). Only model output is touched; requests are unchanged.
 */
import type { Model } from '@openai/agents-core';
/** Wraps a Chat Completions model; Responses API models must not be wrapped. */
export declare function withChatCompletionsContentFilterPassthrough(model: Model): Model;
