# 🚀 CodeBuddy Code v2.184.0 Release

## 📦 Version Information

| Component | Version |
|------|------|
| CodeBuddy Code CLI | v2.184.0 |
| Agent SDK JS | v0.3.304 |
| Agent SDK Python | v0.3.303 |

## ✨ New Features

### macOS osascript out-of-sandbox execution switch

Non-WorkBuddy hosts can explicitly enable out-of-sandbox execution of a single literal macOS osascript command via `CODEBUDDY_CLI_CAPABILITIES=sandbox.native-osascript`, reusing the existing approval and session authorization mechanisms; the default behavior of WorkBuddy Desktop is unchanged.

### Read tool returns line-range metadata

Every successful file read now returns the current line range and the total line count of the file. Truncation semantics align with mainstream implementations: partial reads provide a clear truncation hint together with next-page parameters; edge cases such as overlong single lines, whole files exceeding the token cap, and `offset` beyond the end of the file behave consistently; ACP and sandbox channels return consistent results; paths in hints use absolute paths when outside the working directory, so overly long relative paths no longer appear.

### Model call metrics (model_calls)

The `usage_update` event of streaming JSON adds `model_calls`: per step, it delivers the duration, first-token latency, result, attempt count, stop reason, and the actually used model of each model call, persisted with the session record and replayed when the session is resumed. It is delivered only after the client declares it via `_meta['codebuddy.ai'].modelCallMetrics`, making it easier for integrators to build finer-grained usage observability.

### Session-scoped directory authorization

The file-permission fallback approval now supports a validated directory authorization scoped to the current session, reducing repeated approvals within the same directory; when directory authorization cannot be provided, the original command approval rules apply.

### Web UI experience enhancements

- **Stable default sorting for the agent directory list**: the directory order is fixed to creation order (newest first); answering or working no longer makes rows jump around. If you prefer the old behavior, enable the "Sort dynamically by status" toggle (off by default).
- **Left menu supports pinning session order**: when enabled, the list order no longer switches automatically with task status (off by default).
- **Pinned sessions shown at the top of the "Recent Sessions" overlay**: consistent with the pinned-group experience on the full-screen conversation page.
- **Scheduled tasks support run-now**: the recurring task card adds a "Run Now" button, and the execution record becomes visible immediately after triggering.

## 🔧 Improvements

- **Scheduled tasks stay in the current session**: scheduled tasks by default run in the session that created them; before they fire you can view the next run time and cancel them. A separate session is opened only when another agent is explicitly specified.
- **No more jank from large tool parameter previews**: reduces session jank caused by previews of large tool parameters while keeping the full tool parameters and execution results.
- **Fair scheduling across multiple tasks**: when events from multiple tasks arrive in bursts, execution time is yielded proactively, reducing task-switching and UI response waits.
- **Streamlined tool-mode prompts**: the standard tool mode no longer appends duplicated corrective content to the system prompt, and the first turn of a new session no longer re-injects mode reminders into the user message; corrective nudges apply only when switching modes.
- **Tool alternation loop detection**: when two tools alternate back-to-back for 20 rounds, the tool-loop detection flow kicks in, reducing idle spinning.
- **Structured receipts for REPL background tasks**: moving a command to the background now directly returns a structured handle (status/taskId/id) instead of requiring parsing from text; tool schema queries automatically complete the full definitions of deferred tools.

## 🐛 Bug Fixes

- **More consistent permission decisions after hook rewrites**: after a PreToolUse hook rewrites tool parameters, all permission modes judge based on the rewritten parameters; in plan mode, a hook returning allow no longer bypasses permission confirmation for non-read-only operations; the approval dialog, IDE, and SDK all display the parameters that will actually be executed.
- **Sandbox approvals now run the PermissionRequest hook**: when deleting files inside the sandbox, hitting file/network ask rules, batch-deleting, or requesting privilege escalation, the configured hook runs before the approval dialog appears — no more missed hook events or approvals waiting until timeout.
- **WorkBuddy sandbox ask rules are no longer skipped**: when a command, file, or network ask rule matches, approval triggers normally even if the command ultimately exits with code 0.
- **Overseas sandbox sub-agent language**: in overseas environments when no language is set for the session, replies default to English and Chinese questions get Chinese replies, instead of always replying in Chinese; domestic sessions and sessions with a language set are unaffected.
- **Automatic terminal theme adaptation**: at startup the TUI automatically detects the terminal background brightness and picks a suitable light / dark theme, fixing the issue where body text was nearly invisible on light-background terminals; users who have explicitly configured a theme in settings are unaffected.
- **Sandbox security audit reporting restored**: fixed the silent failure of security analysis and reporting for blocked commands; after an initialization failure, recovery is retried automatically.
- **No repeated prompts for directory authorization**: fixed repeated prompts when switching sessions or resuming execution after approving directory access; confirmed authorizations remain limited to the original session and the original operation.
- **Model refusals are no longer misreported**: when the model natively refuses, the original text is kept, no automatic retry happens, and the conversation can continue instead of being classified as an internal error.
- **Team collaboration fixes**: after an edit-and-resend, the team coordinator can continue running; deleting a team only affects the current team, and teams in other sessions keep running.
- **Host brand takes priority**: the product name delivered by the host is no longer overridden by the CLI default; the product name in the system prompt follows the host configuration.
- **Web UI fixes**: fixed the new-session freeze and message cross-talk, default model settings not taking effect, the dock popup auto-expanding and collapsing, the avatar working-status green dot not showing, menu width jumping across sessions, and attachment preview placeholder names, among other issues.
