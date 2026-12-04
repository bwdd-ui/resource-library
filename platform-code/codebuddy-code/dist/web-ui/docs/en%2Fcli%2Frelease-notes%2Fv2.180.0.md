# 🚀 CodeBuddy Code v2.180.0 Release

## 📦 Version Information

| Component | Version |
|------|------|
| CodeBuddy Code CLI | v2.180.0 |
| Agent SDK JS | v0.3.300 |
| Agent SDK Python | v0.3.299 |

## ✨ New Features

### Models can declare a default tool mode

Model configuration can now declare a default PTC mode through `toolMode`, while explicit user choices still take precedence.

- `CODEBUDDY_CODE_MODE_ENABLED` centrally controls PTC / Minimal modes: the TUI and WebUI permit them by default, while other hosts keep them off by default. When disabled, the mode picker hides both entries, and Standard / Create modes are unaffected
- Programmatic callers must explicitly set `CODEBUDDY_CODE_MODE_ENABLED=1` to enable the capability
- When a model declares no `toolMode`, explicitly declares `direct`, or declares an invalid value, the PTC / Minimal entries are hidden
- Switching to an unsupported model mid-session falls back to Standard and syncs the UI, without changing long-lived preferences such as `toolMode.lastUsed` / `default`

### Automatic memory comes with a summary

On the first turn, automatic memory injection now includes a budget-capped memory summary. Rule-like feedback enters the context together with the summary, which also states when the full memory needs to be read. Memories missing `type` or frontmatter are included at the bottom as unknown, and the summary filters out lines that look like credentials. To disable it, set `CODEBUDDY_MEMORY_SUMMARY=0`.

### Custom builds can package standalone Web UI visual assets

Custom packaging adds `--assets <dir>`: place `page-logo.svg`, `logo.svg` and `pwa-icon.svg` there to override the sidebar / welcome page / sign-in page watermark, the browser tab icon, and the PWA / notification icons. `--page-logo` / `--favicon` / `--pwa-icon` still override individual slots. Only SVG is accepted; the official build and unspecified slots keep their existing assets.

## 🔧 Improvements

- **Local memory prompts rewritten in-house**: memory descriptions, background extraction, relevant-memory selection and staleness reminders are rewritten around a new structure, with examples from office and engineering scenarios; memory types and file formats are unchanged, and existing memories keep working
- **Clearer REPL capability boundaries**: the REPL docs now state that only JavaScript is supported and that TypeScript is not, list the available globals and unavailable host APIs, and suggest replacement tools when `fetch`, `require`, `process` or the DOM is undefined
- **More actionable REPL errors**: error frames include surrounding context, Python-style code gets JavaScript hints that can be applied directly, and the `Bash` command backslash pre-check applies to all hosts
- **`permissions.deny` covers the REPL tool catalog**: denied tools are removed from the REPL catalog, and errors state which rule caused it and advise against retrying the same tool
- **More stable `auto` permission reviews**: model or network errors now trigger automatic retries and model switching, reducing interruptions from transient failures; tune waits with `CODEBUDDY_AUTO_REVIEW_TIMEOUT_MS` and `CODEBUDDY_AUTO_REVIEW_STALL_TIMEOUT_MS`
- **Configurable form wait time**: new `CODEBUDDY_ASK_USER_FOR_STRUCTURED_INPUT_TIMEOUT_MS`; on timeout the form is withdrawn and the model continues
- **Clearer background task states**: blocking waits, progress reads and completion notifications are distinguished, with current state and elapsed time shown, reducing pointless polling and premature reports
- **Subagent scheduling filtered by product configuration**: built-in subagents that a product does not use are filtered out while custom agents keep working; when a built-in subagent is disabled, the message suggests another available type
- **WeChat article attachment support**: supports message format conversion for article attachments and restores history cards, keeping the title, source and original link
- **Copy feedback**: copy actions across the Web UI now report success or failure
- **More toolchain caches allowed in the macOS sandbox**: Homebrew, the pnpm store, nvm download caches and the Yarn global package cache are allowed by default
- **External agent directories no longer allowed by the sandbox by default**: the shared skill directory is kept, and saved user configuration is not selectively cleaned up
- **Readable truncation for long names in the Web UI**: root directory names in the explorer are no longer squeezed by buttons, and truncated session titles and task template descriptions can be inspected on hover

## 🐛 Bug Fixes

- **Safer restoration of sensitive history**: when a mapping is missing, the ciphertext is kept instead of failing the whole turn; reasoning content stays encrypted and is not sent in plaintext with later requests (#167109)
- **"Copy request ID" missing traceId during a turn**: when tool callbacks have not returned, live frames such as reasoning frames and tool updates now also carry the current run's traceId (#130672)
- **Model misreading MCP structured-only results as no output**: the model no longer sees only "(No output)" and concludes there is no data
- **Plugin install failing after a same-named marketplace changes source**: installing or refreshing a plugin no longer fails while another process still holds the old marketplace cache
- **Team task cold-start resumption**: fixes errors when waking members after a restart, mismatched progress links, members ended permanently after exit, and team identity not being restored in time after a restart (#171597)
- **UTF-8 files containing Chinese corrupted by Edit**: when the sampling window happens to split a Chinese character, the file is no longer misdetected as GBK (#172447)
- **Clearer NotebookEdit description**: corrected the cell ID and insert / delete documentation (#168401)
- **REPL tools and runtime globals can no longer be overridden**: provided tool names and runtime globals can no longer be overwritten by user code, and removed tools clearly report that they are unavailable
- **Custom models no longer send platform identity headers**: when a custom model connects directly to a third-party endpoint, identity information is no longer sent to the user-configured service
- **REPL tools lost after compaction**: after compacting a conversation, Bash / ViewImage and MCP methods are no longer cleared
- **Cannot rewind after compaction**: double-Esc / `/rewind` can still select pre-compaction prompts, and file changes under PTC / Code Mode can be rewound separately
- **Slow resumption of long sessions**: history messages are no longer rescanned repeatedly
- **`/goal` evaluation failing and context bloat**: changing the session model no longer prints "Goal evaluation unavailable" every turn; stop feedback is written once, so context stops growing quickly
- **Esc in Vim INSERT mode interrupting the reply**: Esc still cancels in NORMAL mode and standard editing mode
- **`/clear` executed twice as `/clear/clear`**
- **Windows search not entering junction directories**: subdirectories and files under junctions no longer disappear from results
- **Windows failing to connect to SSH remote workspaces**: fixes the connection failing immediately (HTTP 502) after preparation succeeded
- **Subagent built-in tool lists incompatible with MCP declarations**: with an empty built-in list, authorized MCP tools are now directly usable
- **Duplicate entries in the Web UI history list**: differing path casing no longer produces duplicates
- **Collapsed height of the write-file preview in the Web UI**: written content can be viewed in full
- **Mod entries flickering when switching clones in the Web UI**
- **Input and long-draft editing**: long content no longer bypasses paste folding, the edit area follows the cursor, and input and navigation work better on small terminals
- **Woken agents flickering between states**: they now show as running while executing and only settle to completed after answering
- **Agent Home inventing or missing incoming messages**: under frequent incoming messages, agents no longer repeatedly invent "the next message" and get rejected, nor miss later real messages as a result
- **Long-term memory could not be updated after disabling sensitive-information protection**
- **Built-in devcloud relay gateway URL being overridden**: the default is now http, and manually saved URLs are no longer overwritten
- **Custom-build user data directories splitting**: MCP configuration, memory monitoring and crash diagnostics, and enterprise policy caches follow the customer-configured directory, and background prompts use the customer binary name
- **Wording when a REPL cell is stopped by the user**: clearly attributed to a user-initiated stop instead of sharing the timeout wording that suggests a fault

## 📝 Documentation

- Updated the version notes and navigation of the CLI documentation site
