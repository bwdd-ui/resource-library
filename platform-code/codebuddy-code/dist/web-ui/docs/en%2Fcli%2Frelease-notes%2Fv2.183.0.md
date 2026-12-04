# 🚀 CodeBuddy Code v2.183.0 Release

## 📦 Version Information

| Component | Version |
|------|------|
| CodeBuddy Code CLI | v2.183.0 |
| Agent SDK JS | v0.3.303 |
| Agent SDK Python | v0.3.302 |

## ✨ New Features

### Choose Whether Agents Auto-Resume When Opened

Web UI settings add an "Auto-resume when opening an agent" toggle:

- On by default, keeping the existing behavior of resuming a finished agent as soon as you open it
- When off, opening an agent only shows its history; click "Rerun" or send a message to resume
- Refreshing the page or reconnecting to a remote no longer implicitly restarts stopped agents

### Multi-Root Workspaces in the Explorer

The Web UI explorer can open multiple directories at once, each in its own section with independent collapse and refresh. "Add Folder" appends a directory to the workspace and syncs access permissions automatically; "Open Folder" keeps its original replace behavior.

### Scheduled Task Results in the Conversation

When a scheduled task fires, a result bar appears in the conversation showing status, duration, and failure reason, with a one-click jump to the "Run History" details. The result bar persists across refreshes and session reloads.

### Markdown in btw Side Chat

Side chat answers render headings, lists, code blocks, and links as Markdown, matching the look of the main chat.

### Resume a Goal Without Starting a New Turn

When a host resumes a session goal, it can now restore the goal without immediately starting a new turn. A regular message sent while the goal is paused becomes the turn itself, and the goal continues after it ends, instead of racing with an automatic continuation.

## 🔧 Improvements

- **Easier remote SSH host setup**: When accessing the Web UI gateway via a domain name or LAN address (including remote scenarios like DevCloud relays), you can add hosts with passwords or private keys directly; protection is provided by gateway authentication
- **Faster session resume**: Shorter waits when resuming local sessions and reading command and skill catalogs
- **Faster MCP in cloud sessions**: With many MCP connectors mounted, tool lists refresh concurrently; read-only MCP tools run in parallel, so a batch takes as long as its slowest call
- **Command approvals reused per session**: Approved commands can be reused within the same session and working directory; changing any segment of a compound command prompts again
- **Leaner tool mode reminders**: Reminders are no longer repeated when the mode hasn't changed, while mode switches, model capability fallbacks, and session resumes still get timely corrections
- **Clearer footer hints**: The permission mode switch hint is now `⇧tab`; `? for shortcuts` is hidden in non-default modes, when the input has content, or when space is tight; the footer gold is darker for better readability on light terminals
- **Narrow desktop windows**: Narrow windows are no longer mistaken for mobile, and Enter-to-send works normally again
- **Switching permission modes during background tasks**: Switching permission modes while background tasks are running now immediately tells you to wait for them to finish, instead of causing every subsequent turn to fail

## 🐛 Bug Fixes

- **Interactive card display and calls**: Fixed interactive cards not showing on deferred calls, being misidentified after history restore, and executing repeatedly; fixed payment cards failing to mount and card calls breaking after plugin services were renamed; MCP server names containing spaces are now supported, and plugin-internal calls follow user permission rules
- **Agent Teams availability**: Background tasks in hosts such as cloud pipelines regain Agent Teams capabilities; messages from teammate sessions are no longer wrongly rejected after a restart; team containers can be persisted, with the on-disk path shown in the result
- **Team lead message failures**: Fixed follow-up messages and teammate replies failing after launching a background agent and becoming team lead
- **Tool mode switch rejected**: Fixed some clients being wrongly rejected when switching tool modes
- **Auto-approval rejecting commands**: Fixed auto-approval wrongly rejecting commands in some tool modes
- **Session goal stability**: Completed goals no longer "come back to life"; changing or resuming a goal no longer triggers an unnecessary evaluation of the interrupted turn; pausing a goal immediately stops an in-progress evaluation; hosts no longer wrongly show "no current goal" after reconnecting; desktop local sessions support pausing, resuming, editing, and clearing goals
- **`codebuddy agents` crash on startup**: Fixed the command exiting with an error immediately on launch
- **Too many AskUserQuestion questions**: More than 4 questions now prompts you to split them before the dialog appears, instead of failing after you answer
- **Empty file creation failures**: Fixed hardened systems failing to create empty files, which broke tasks such as expert teams
- **Sessions stuck in "Preparing"**: Sessions no longer hang forever when a plugin refresh stalls
- **REPL sub-tool failures hidden**: REPL scripts now report sub-tool failures faithfully when they finish, and the collapsed view no longer duplicates the error count
- **REPL sandbox hardening**: Fixed a security issue where sandbox code could escape to the host via exception objects
- **Forked session workspace**: Tasks forked from a session now inherit the source session's working directory and context
- **File download permissions**: File downloads are restricted to the working directory and additional directories to prevent unauthorized access
- **Adding remote hosts on Windows**: Fixed adding SSH remote hosts on Windows failing because scripts were wrongly flagged as unsafe
