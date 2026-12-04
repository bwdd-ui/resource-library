# 🚀 CodeBuddy Code v2.182.0 Release

## 📦 Version Information

| Component | Version |
|------|------|
| CodeBuddy Code CLI | v2.182.0 |
| Agent SDK JS | v0.3.302 |
| Agent SDK Python | v0.3.301 |

## ✨ New Features

### More control over session goals

Hosts can now manage session goals that survive cold resumes: editing a goal while it runs reuses the current turn, while pausing or clearing only stops automatic continuation and never interrupts work in progress. Sensitive-file approvals also follow your configured policy when an error or timeout occurs.

### Choose which status items the footer shows

The footer status line can now be configured by granularity through `tui.statusLine`:

- Available values: `model` `reasoning` `agents` `shortcuts` `permission` `thinking` `shells` `git-branch` `context-remaining` `tokens`
- Leave it unset to show everything, or set an empty array to hide all configurable items
- The new `git-branch` segment shows the branch of the current working directory and hides itself outside a git repository

### New `/new` command

`/new` starts a fresh conversation while keeping the existing terminal output, inheriting the current session settings; earlier conversations can still be restored with `/resume`. `/clear` keeps clearing the screen before starting a new conversation.

### osascript approval on desktop

The macOS desktop app now supports running a single osascript command outside the sandbox. Under default permissions a general approval card shows a multilingual risk warning, offering allow-once, allow-for-session, or deny; full-access mode skips approval. Session grants are reused by program name only, never across sessions and never persisted. Pipelines, compound commands, dynamic expansion, and path-style program invocations do not go through this dedicated path.

## 🔧 Improvements

- **Custom exclusion paths**: custom paths excluded from automatic backup and paths deleted directly are merged with the built-in exclusion rules across macOS, Windows and Linux; exclusions are delivered through the new protocol instead of the old fields in the backup toggle request
- **Lower memory usage for long sessions**: pre-compaction turns are no longer kept in memory for in-run rewinds, so memory after repeated compaction drops noticeably; compacted files and conversation rewinds keep working, and saved earlier conversations remain viewable
- **Less memory with large outputs**: when model output is consumed slowly, reading from upstream pauses instead of letting unread content pile up; output stays complete when consumption resumes, and the connection is released properly when a task stops
- **Complete usage on every turn-end event**: main-thread turns and subagent turns end with the real accumulated input / output / cache read-write usage and the responding model, while turns that never reached a model carry none

## 🐛 Bug Fixes

- **A denied approval no longer ends the whole turn**: when an ACP tool approval is denied, dangerous operations are still blocked, but the denial now returns to the model as tool feedback so it can continue; real cancellations and plan rejections keep their stop semantics
- **Reading different files no longer looks like a tool loop**: after a rule match, a loop re-check runs first, and execution continues without an extra confirmation when it is not a repeat
- **Session recovery no longer stuck on a cached address**: when the locally cached service address is missing or stale, resume uses the address from the same product configuration, and a failed replay no longer exits the process
- **MCP servers recover after disconnection**: after a remote server recycles a session, tool listing and reconnection no longer interrupt each other, a reconnect no longer closes a freshly established connection, and the server's tools become available again in the session
- **First image read in cloud sandboxes no longer fails**: the blob path given for an image placeholder now exists inside the sandbox, so the model no longer has to search for the uploaded file
- **More stable first Web UI connection**: creating a background agent waits for the worker address to register, so the first ACP connection no longer returns 502 due to a startup race
- **New agents match the main input box**: the tool mode shown and submitted inherits the main session's current mode independently, so PTC, Minimal and Create no longer fall back or flicker; creating a colleague or resuming a session preserves the inherited mode
- **Background collaboration no longer piles up messages**: busy agents no longer queue until timeout; messages are delivered at the next opportunity after the deadline, and tasks no longer look stuck
- **Long-session context management**: background collaboration sessions compact automatically when context grows to a threshold or approaches the model window, avoiding the cost and unresponsiveness of resending a long history
- **Failed actions explain the next step**: errors such as a missing task, a duplicate completion, or missing acceptance material now state what is missing and how to fix it
- **Timelier colleague status updates**: after a channel @ mention of a paused colleague, or that colleague speaking, the list and member rows leave "paused" together and show current activity
- **Left and right run states agree**: when the left side shows running, the right input box becomes stoppable without waiting for the first model token; a network disconnect alone never turns a task into failed or idle
- **Quieter channel broadcasts**: @all only syncs context, no longer marks every colleague as mentioned, stays silent when there is nothing new, and empty replies are not forwarded
- **Clone replies land in the channel**: the main session now handles channel envelopes as channel speech instead of treating an @ mention of the clone as a direct message, so answers no longer land only in private messages
- **Processing indicators no longer shift history**: the in-progress indicator is a floating overlay, so members starting or finishing work does not change the scroll position of history messages
- **More accurate Goal cancellation at startup**: cancelling during the startup phase after a pause replaced the run controller, or while in the runtime recycle window, is no longer reported as an internal error
- **Inline suggestion placeholder renders correctly**: the first character is properly dimmed instead of looking like text the user already typed
- **Rewind menu no longer false-alarms**: after editing an existing file repeatedly, the rewind menu no longer reports "no code changes"
- **Brief app stalls no longer look like network errors**: when a proxy rule lookup times out and the same address already has a usable verdict from the last 5 minutes, that verdict is reused; never-queried addresses and explicit denials still report errors as before
- **Tool call ID reuse no longer errors**: when the model reuses a tool call ID, history pairs correctly and the conversation continues; large tool result files are no longer overwritten by later output
- **Pasted images no longer disappear for root users**: images survive switching sessions and coming back, and history replay shows pasted images and session attachments from the root home directory
- **`/new` no longer repeats the welcome message**: starting a new conversation keeps existing terminal output, while `/clear` still shows the new session welcome
- **Branch sessions no longer inherit the source goal**: branch sessions can set, pause and clear goals independently, and normal sessions keep goal recovery
