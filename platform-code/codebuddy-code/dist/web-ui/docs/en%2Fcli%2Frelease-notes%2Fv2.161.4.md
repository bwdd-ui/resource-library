# 🚀 CodeBuddy Code v2.161.4 Release

## 📦 Version Information

| Component | Version |
|------|------|
| CodeBuddy Code CLI | v2.161.4 |
| Agent SDK JS | v0.3.273 |
| Agent SDK Python | v0.3.272 |

## ✨ New Features

### Identity Card for New Agents on Web

When creating a new agent in the Web interface, an avatar and name are assigned by default. Before the first message, you can click the avatar to pick a new one from the avatar library or click the name to rename it. After the conversation starts, you can also click the avatar and name in the top bar to change them, and the selected avatar is saved together with the first message. The avatar and name of the main CodeBuddy conversation remain unchanged.

## 🐛 Bug Fixes

- **No more port conflicts when teammates start concurrently**: Fixed multiple teammates (brokered jobs) competing for the same port when starting concurrently, leaving some teammates "alive but unable to create a session".
- **Teammates no longer appear hung after restarting**: Fixed teammates erroring out and exiting on restart because the target session had not been created successfully. A new session is now created automatically and the teammate is restored to a usable state.
- **`/compact` supports conversations with images**: Fixed `/compact` failing to run in conversations containing images; a warning is shown when compression fails. Internal process information such as compression summaries no longer appears in collapsed terminal conversations.
- **Web UI new agent status display fixes**: Fixed the main Agent mode pill disappearing after creating a new agent in the Web UI, streaming body text repeatedly collapsing, and sidebar running status and summaries not updating promptly.
