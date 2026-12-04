# 🚀 CodeBuddy Code v2.181.0 Release

## 📦 Version Information

| Component | Version |
|------|------|
| CodeBuddy Code CLI | v2.181.0 |
| Agent SDK JS | v0.3.301 |
| Agent SDK Python | v0.3.300 |

## ✨ New Features

### Plugin evaluation with `plugin eval`

New `plugin eval` and `plugin eval init` let plugin authors verify plugin behavior systematically:

- Write evaluation cases and run ablation comparisons, scored by free or model graders
- MCP mocking with record and replay makes evaluations reproducible
- Produce JSON and local HTML reports for review and sharing
- Cost and budget use gateway credits, with an upper bound via `--max-cost-credits`

### Plugin testing with `plugin test`

New `codebuddy plugin test` runs the test files shipped with a plugin directly in its directory. Tests can call every capability like a plugin and can register hooks at the lowest layer to simulate host responses; the command reports why each test passed or failed, so authors can verify hook behavior locally instead of waiting to debug after installing into a host.

### Clearer plugin MCP permissions and naming

- MCP permission rules now support whole-server authorization: a trailing `(*)` / `()` treats the rule as whole-tool or whole-server, and a whole-server deny also hides its tools
- Custom agents can use all tools of an MCP server directly, which keeps configuration simple
- Plugin MCP servers and tools use a unified name that includes the plugin, so same-named servers from different plugins no longer conflict

> The naming change is a breaking change: permission rules, disabled lists and hook matchers written for old plugin MCP server names must be rewritten, and plugin MCP OAuth requires signing in again. See the plugin reference.

## 🔧 Improvements

- **Model and reasoning level always visible in the input footer**: the current model and level are always shown and refresh immediately after switching; the welcome page no longer repeats them, hints no longer wrap on narrow terminals, and the layout is more compact
- **Approved commands prefer a one-time sandbox token**: approved commands first run in the sandbox with a one-time execution token for better control; it falls back to local execution only when the command is confirmed not to have started and the token or sandbox preparation fails
- **Faster plugin and skill loading**: concurrent tasks reuse component reads from installed plugins, cutting duplicate loads while keeping each task's configuration isolated
- **More stable automatic mode reviews**: when the review model occasionally errors or returns a malformed answer, a decision is now easier to reach, so fewer actions are wrongly blocked
- **MCP tool input closer to the server declaration**: the parameter constraints the model sees and the server-side validation use the same schema, reducing rejected parameters
- **More complete per-turn usage in stream-JSON**: usage and credits settled per turn are reported during long-lived execution, with stable stage identities and unchanged session-wide usage semantics
- **Unified plugin configuration syntax**: plugin option environment variables and configuration placeholders follow the official forms, with shared defaults and enum filtering for MCP / LSP / MCPB; this is a breaking change, and old forms must be migrated as described in the plugin reference

## 🐛 Bug Fixes

- **Messages can be sent after a session reattaches**: when the host reloads history while background tasks run, new messages are no longer rejected with error 10000, and MCP tools keep working
- **Intermittent Fork failures**: sessions with failed responses or retry records before the Fork point can now be forked normally
- **Line breaks in mobile browser input**: the soft keyboard's return key inserts a newline and sending uses the button on the right; on desktop, Enter still sends and Shift+Enter still inserts a newline
- **False "add directory" error on cloud hosts**: the desktop app can confirm the selected directory after switching to a cloud host; tool failures now show a prominent ERROR label with wrapped text instead of being truncated
- **No more repeated 502s on Web UI cold start**: frame bus connections during agent worker cold start or exit use bounded retries and settle into an offline state
- **More stable long-session evaluation and compaction**: Goal / Stop evaluation switches models as needed in long sessions, and large task lists no longer cause repeated compaction
- **PTC fixes**: fixes media results losing local paths (so artifact cards did not render), internal tools losing parent-child links, and the full plan not being shown before plan approval
- **More reliable edit-and-resend**: edit-and-resend no longer switches conversation history before the new message is accepted, and a cancelled or failed send keeps the old conversation
- **More accurate connector and MCP recovery**: the tool catalog refreshes immediately after a transient connector failure, and tool failures show the server's explanation while later requests continue
- **No repeated retries when a custom model is out of quota**: insufficient balance or arrears are reported directly, while ordinary rate limiting still retries as before
- **Safer background task exits**: an unknown exit status no longer drags down the whole session as a terminal exit code, and stopped tasks no longer appear as "process exited unexpectedly"
- **More diagnosable SSH remote connections**: connection failures leave the reason in local logs, and Windows no longer reports a connection failure after successful authentication
- **macOS default delete allowances completed**: default delete allowances now cover the current user's temporary directory and path aliases, while existing explicit restrictions remain
- **More complete stream-JSON output**: normal completion includes all reply text that arrived before the terminal state, and turn completion with usage fires only after the final response is written to history, so nothing is occasionally missing
- **Plugin runtime hardening**: alongside `plugin test`, many boundary cases in sandbox boundaries, parameter validation and streaming finalization for hooks, tests, views and the REPL were hardened, making plugins more stable
