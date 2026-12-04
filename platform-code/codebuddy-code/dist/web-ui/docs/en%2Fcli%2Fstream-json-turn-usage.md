# Stream-JSON Per-Turn Usage Events (usage_update)

> Applies to: integrators running `codebuddy` with `--output-format stream-json`, especially SDKs,
> IDE backends and platform services that keep a long-lived `--input-format stream-json` connection
> and send multiple prompts. Goal: **obtain the tokens and credits a turn has already consumed while
> the turn is still running**, and restore them per turn when a session is resumed.

## TL;DR

1. Each time a model call completes, or a supported generation-type tool completes, stdout gains one
   `{"type":"system","subtype":"usage_update", ...}` message with `kind: "stage"` in its metadata.
2. Shortly before a turn ends, one `kind: "snapshot"` `usage_update` is emitted, followed by the turn's
   `result`; `result._meta["codebuddy.ai/turnUsage"]` is **identical** to that snapshot.
3. Aggregate by `(session_id, requestId, stage.id)` and **overwrite** the same stage; never add up
   stage, delta, total and snapshot values.
4. `result.usage` remains the **session-cumulative** token count, and `total_cost_usd` remains a USD
   field; credits are never written into either.
5. Older consumers that do not recognize `usage_update` can ignore it; all other output is unchanged.

---

## 1. Event Ordering

For a user turn that calls the model twice with one tool call in between, the usage-related order is:

```text
init -> user -> model call 1 content/tool calls + usage_update(stage, M1)
     -> tool result -> model call 2 content + usage_update(stage, M2)
     -> usage_update(snapshot) -> result (with the same snapshot in _meta)
```

- Stage events may interleave with content and tool frames. Only this is guaranteed: **every
  usage_update of the turn comes before that turn's `result`**, and the snapshot event is immediately
  before `result`.
- If M1 and M2 each consume 2.5 credits, the two stage events carry `delta.credits` of `2.5` and
  `2.5` and `total.credits` of `2.5` and `5`, with a terminal snapshot of `5`.
- The next user message has a new `requestId` and starts from an empty stage set.

## 2. Stage Events (kind: stage)

```json
{
  "type": "system",
  "subtype": "usage_update",
  "uuid": "0198a1b2c3d47e5f8a9b0c1d2e3f4a60",
  "session_id": "session-id",
  "_requestId": "0198a1b2c3d47e5f8a9b0c1d2e3f4a5b",
  "_messageId": "0198a1b2c3d47e5f8a9b0c1d2e3f4a5c",
  "_meta": {
    "codebuddy.ai/requestId": "0198a1b2c3d47e5f8a9b0c1d2e3f4a5b",
    "codebuddy.ai/messageId": "0198a1b2c3d47e5f8a9b0c1d2e3f4a5c",
    "codebuddy.ai/turnUsage": {
      "version": 1,
      "scope": "turn",
      "kind": "stage",
      "requestId": "0198a1b2c3d47e5f8a9b0c1d2e3f4a5b",
      "stage": {
        "id": "model:0198a1b2c3d47e5f8a9b0c1d2e3f4a5c",
        "source": "model",
        "messageId": "0198a1b2c3d47e5f8a9b0c1d2e3f4a5c",
        "model": "reported-model-id",
        "usage": {
          "input_tokens": 100,
          "output_tokens": 10,
          "cache_read_input_tokens": 20,
          "cache_creation_input_tokens": 5
        },
        "credits": 2.5
      },
      "delta": {
        "usage": {
          "input_tokens": 100,
          "output_tokens": 10,
          "cache_read_input_tokens": 20,
          "cache_creation_input_tokens": 5
        },
        "credits": 2.5
      },
      "total": {
        "usage": {
          "input_tokens": 100,
          "output_tokens": 10,
          "cache_read_input_tokens": 20,
          "cache_creation_input_tokens": 5
        },
        "credits": 2.5,
        "creditStatus": "known"
      }
    }
  }
}
```

### Fields

| Field | Meaning |
|---|---|
| `_requestId`, `_meta["codebuddy.ai/requestId"]`, `requestId` | This user turn. Clients can specify it in the input message's `_meta["codebuddy.ai/conversationRequestId"]`; see [Headless Mode](headless.md). |
| `_messageId`, `_meta["codebuddy.ai/messageId"]` | Only present on stage events, equal to `stage.messageId`. |
| `stage.id` | Stable stage identity used for deduplication and overwriting. Model calls use `model:<messageId>`; tools use `generation-tool:<tool-name>:<call-id>`. |
| `stage.source` | `model` or `tool`. |
| `stage.messageId` | Model stage: the generation ID of that model call (not the frame `uuid`, and not the history entry ID). Tool stage: the model call ID that started the tool, and may be absent. |
| `stage.model` / `stage.tool` | Optional model / tool name, possibly filled in at the terminal state; filling it in does not change stage identity or values. |
| `stage.usage` | Billable tokens reported for this stage. Always 0 for tool stages. |
| `stage.credits` | Credits reported for this stage; **omitted** when not reported, never filled with 0. |
| `delta` | Change of this event relative to the **previous report of the same stage**; the first report equals `stage` itself, and may be 0 or negative when a stage is corrected. |
| `total` | Sum of all stages in the turn so far — a snapshot, not an increment. |

The same stage may be reported more than once, for example when a tool finishes before its credits are
settled. No event is sent when the values do not change.

## 3. Terminal Snapshot and result

When a turn ends (success, cancellation or error), a snapshot event is emitted first:

- `kind: "snapshot"`, with `total` and the full `stages` array;
- no `stage` or `delta`, and no outer `_messageId`;
- if the turn's `result` carries context metadata (such as `codebuddy.ai/contextUsed`,
  `codebuddy.ai/contextWindow`, `codebuddy.ai/usageByCategory`), the snapshot event's `_meta` carries
  the same.

The turn's single `result` follows, with `_meta["codebuddy.ai/turnUsage"]` exactly equal to the
snapshot above:

```json
{
  "type": "result",
  "subtype": "success",
  "is_error": false,
  "result": "final answer",
  "session_id": "session-id",
  "_requestId": "0198a1b2c3d47e5f8a9b0c1d2e3f4a5b",
  "usage": {
    "input_tokens": 100,
    "output_tokens": 10,
    "cache_read_input_tokens": 20,
    "cache_creation_input_tokens": 5
  },
  "total_cost_usd": 0,
  "_meta": {
    "codebuddy.ai/requestId": "0198a1b2c3d47e5f8a9b0c1d2e3f4a5b",
    "codebuddy.ai/turnUsage": {
      "version": 1,
      "scope": "turn",
      "kind": "snapshot",
      "requestId": "0198a1b2c3d47e5f8a9b0c1d2e3f4a5b",
      "total": {
        "usage": {
          "input_tokens": 100,
          "output_tokens": 10,
          "cache_read_input_tokens": 20,
          "cache_creation_input_tokens": 5
        },
        "credits": 2.5,
        "creditStatus": "known"
      },
      "stages": [
        {
          "id": "model:0198a1b2c3d47e5f8a9b0c1d2e3f4a5c",
          "source": "model",
          "messageId": "0198a1b2c3d47e5f8a9b0c1d2e3f4a5c",
          "model": "reported-model-id",
          "usage": {
            "input_tokens": 100,
            "output_tokens": 10,
            "cache_read_input_tokens": 20,
            "cache_creation_input_tokens": 5
          },
          "credits": 2.5
        }
      ]
    }
  }
}
```

The excerpt above omits existing fields such as duration, permissions and `modelUsage`. Because the
example is the first turn of a session, `result.usage` happens to equal the turn total; from the second
turn on, `result.usage` is cumulative for the whole session while `turnUsage.total.usage` only covers
the current turn.

## 4. Aggregation Rules

- Store stages under `(session_id, requestId, stage.id)` and **overwrite** the old value when a new event
  with the same key arrives. Different `stage.id` values are separate consumption even with equal amounts.
- Once you aggregate by stage, do not additionally add `delta`; `delta` only serves consumers that show
  increments.
- `total` and `snapshot` are snapshots: replace displayed values with them and never add them to stage
  values.
- The terminal snapshot and the snapshot in `result` are the same fact; do not count them twice.
- Late events always carry their original `requestId` and belong to that turn, not to the turn the
  consumer is currently displaying.
- The frame `uuid` is a delivery identity only and must not be used for billing deduplication.

## 5. Coverage

Consumption counted into a turn includes:

- every completed model call of the turn, including calls inside tool loops;
- model calls inside foreground subagents (the `Agent` tool), counted into the root request that started them;
- generation-type tools that returned a completed result: `ImageGen`, `ImageEdit`, `VideoGen`,
  `AudioTranscribe`;
- model calls already billed upstream but producing no output (for example an empty response with only
  reasoning), still reported as that call's stage and stored in session history so they replay after a
  session is resumed.

Other tools never derive prices from names, token counts or numbers in their output.

## 6. Credit Completeness (creditStatus)

`credits` comes only from credit facts reported by models or tools. It never converts tokens into money
and does not represent currency or context usage.

| Value | Meaning |
|---|---|
| `known` | Every recorded stage reported credits (a legitimate 0 counts). |
| `partial` | Some stages reported credits and the rest did not. |
| `unknown` | No stage reported credits, or the turn has no stages yet. `total` then has no `credits`. |

Illegal or missing credits are always omitted and never treated as 0. Even when `known` during
execution, it only represents consumption that has **already happened** and never predicts later calls.

## 7. Cancellation and Errors

- On cancellation or error, already reported consumption stays in the terminal snapshot.
- If the turn is cancelled before any model call completes, the snapshot is `stages: []` with all tokens
  0, `creditStatus: "unknown"` and no `credits`; it never carries the previous turn's consumption.
- After cancellation, `result` keeps the existing terminal semantics (`subtype: "success"`,
  `is_error: false`, `terminal_reason`). If no answer completed before the interruption,
  `result.result` is an empty string and never returns the previous turn's answer.

## 8. Resuming a Session (--resume)

When replaying history on resume, before the final `result` of the replay the CLI emits one
`kind: "snapshot"` `usage_update` for every turn in history that recorded stages (including turns whose
credits are `unknown`):

- it uses the original `requestId` and `stage.id`, has no `delta`, and represents existing facts rather
  than new consumption;
- stage order in `stages` is not guaranteed to match the original, so match by `stage.id`;
- the replay `result` carries no `turnUsage`; a new turn after resuming is counted independently per
  sections 1–3.

## 9. Compatibility

| Existing field | Behavior |
|---|---|
| `assistant.message.usage` | Unchanged: tokens of a single call, without credits. |
| `result.usage` | Unchanged: session-cumulative tokens. |
| `result.total_cost_usd` | Unchanged: a USD field; credits are never written into it. |
| Context metadata (`contextUsed` / `contextWindow` / `usageByCategory`) | Unchanged: a snapshot of current context usage; do not add it to billable tokens. |
| Terminal type and `terminal_reason` | Unchanged. |

## 10. Relation to ACP usage_update

ACP mode (`--acp`) uses the same `usage_update` event family. Both share the request and generation
attribution metadata keys but carry different payloads:

| | ACP | Stream-JSON |
|---|---|---|
| Envelope | JSON-RPC notification `session/update` | stdout message `type: "system"` |
| Discriminator | `update.sessionUpdate: "usage_update"` | `subtype: "usage_update"` |
| Request attribution | `update._meta["codebuddy.ai/requestId"]` | Same key, plus `_requestId` |
| Generation attribution | `update._meta["codebuddy.ai/messageId"]` | Same key, plus `_messageId` |
| Consumption payload | `cost.amount` (credits, empty `currency`) and `_meta["codebuddy.ai/requestCredits"]` | `_meta["codebuddy.ai/turnUsage"]` |
| Context usage | `used` / `size` | Context metadata, see section 9 |

The ACP payload format is unchanged; stream-JSON additionally provides stable stage identity and credit
completeness.
