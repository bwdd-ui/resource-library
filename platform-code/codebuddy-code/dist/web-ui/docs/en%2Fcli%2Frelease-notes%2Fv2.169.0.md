# 🚀 CodeBuddy Code v2.169.0 Release

## 📦 Version Information

| Component | Version |
|------|------|
| CodeBuddy Code CLI | v2.169.0 |
| Agent SDK JS | v0.3.284 |
| Agent SDK Python | v0.3.283 |

## ✨ New Features

### Conversation Tab in the Full-Screen Workbench

The full-screen workbench adds a pinned conversation tab that shows the current session title. You can switch between the conversation and tabs such as files and terminals, and the session state is preserved after switching.

## 🔧 Improvements

### Smoother Built-in Browser

- The address bar focus state is aligned with Chrome: a filled capsule normally, darker on hover, and a clear focus ring when focused.
- Tabs are now laid out seamlessly, with the active tab forming one continuous block with the content below.
- Browser tabs show the site favicon, falling back to a globe icon when it is unavailable.

### Mods Page and Navigation

- The "Plugins" entry in the left navigation bar has moved into the avatar menu at the bottom, reducing space used on the left rail.
- "Add Mod" and "Create with AI" in the Mods page header now share the same width side by side, and wrap together as a group in narrow windows.

## 🐛 Bug Fixes

### Browser Preview

- Blank pages no longer show a white background in the dark theme; the blank canvas follows the app's light or dark theme.
- After collapsing the right workbench, browser web pages no longer float over the interface or become impossible to close.
- Re-expanding the workbench no longer refreshes the page, and back/forward history and scroll position are preserved.

### File Preview

- Only one column of line numbers is shown when viewing a newly created file.
- Edit cards display diffs using the edit snippet fixed for the current turn, and highlighting is no longer occasionally lost due to session state changes.
