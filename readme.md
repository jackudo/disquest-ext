# DisQuest — Auto Discord Quest

[![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/mv3/intro/)
[![Discord](https://img.shields.io/badge/Discord-Join_Server-5865F2?style=for-the-badge&logo=discord&logoColor=white)](https://discord.gg/GaZnbE6eK)
[![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)

Chrome extension (Manifest V3) that automatically completes Discord Quests directly from your browser. No external server, no terminal — just install, open Discord Quest Home, and click start.

> [!CAUTION]
> Using this on a user account may violate the [Discord TOS](https://discord.com/terms) and can lead to account suspension. Use at your own risk.

## Features

- **One-Click Quest Completion** — Click the DisQuest button and all accepted quests are processed automatically
- **Real-Time Progress Dashboard** — Floating panel with live progress bars for each quest
- **Bilingual UI** — Switch between Indonesian (ID) and English (EN) instantly
- **Pixel Arcade Theme** — Neon green + pink retro gaming aesthetic with pixel fonts
- **Draggable Widget** — Move the floating button anywhere on screen, position is saved
- **Help Panel** — Built-in usage guide accessible from the widget
- **User-Agent Spoofing** — Automatically spoofs Electron/Discord desktop client UA via DNR rules
- **Webpack Module Access** — Hooks into Discord's webpack runtime to call quest APIs directly
- **No External Server** — Everything runs in-browser, no data leaves your machine

### Supported Quest Types

| Type | Method |
|------|--------|
| `WATCH_VIDEO` | Video progress API |
| `WATCH_VIDEO_ON_MOBILE` | Video progress API |
| `PLAY_ON_DESKTOP` | Heartbeat API |
| `STREAM_ON_DESKTOP` | Heartbeat API |
| `PLAY_ACTIVITY` | Heartbeat API |

## How It Works

1. **`user-agent-override.js`** — Runs at `document_start` in the MAIN world. Overrides `navigator.userAgent` to mimic the Discord Electron desktop client so Discord serves quest APIs that expect a desktop client.

2. **`rules.json`** — Declarative Net Request rules that set the `User-Agent` header on all requests to `*discord.com/*` to match the Electron client UA.

3. **`quest-home.js`** — Content script that builds the floating UI widget (launcher button + panel). Handles rendering, drag-and-drop, language toggle, help view, and listens for quest progress updates via `postMessage`.

4. **`quest-code.js`** — Injected into the MAIN world by `background.js`. Waits for Discord's webpack runtime, extracts quest stores and API modules, then processes each quest sequentially:
   - Video quests → POST `/quests/{id}/video-progress` with incremental timestamps
   - Play/stream quests → POST `/quests/{id}/heartbeat` with stream keys and 20s intervals

5. **`background.js`** — Service worker that listens for messages from the content script, injects `quest-code.js` into the page's MAIN world with the extension version.

## Installation

### From Source (Developer Mode)

1. Download or clone this repo:

```sh
git clone https://github.com/jackudo/disquest-ext.git
```

2. Open Chrome and navigate to `chrome://extensions`
3. Enable **Developer mode** (top-right toggle)
4. Click **Load unpacked**
5. Select the `DisQuest-release` folder
6. The DisQuest icon should appear in your extensions bar

## Usage

1. Open **Discord** in your browser (must be the Quest Home page)
2. **Accept** the quests you want to complete in Discord first
3. Click the **DisQuest button** (floating green pixel button at bottom-right)
4. The panel opens showing all your active quests with progress bars
5. Quests are processed **one at a time** — watch the progress fill up
6. When all quests are done, you'll see "All clear!"

### Widget Controls

| Control | Description |
|---------|-------------|
| **Launcher button** | Click to start quest processing. Drag to reposition. |
| **Chevron arrow** | Open/close the progress panel |
| **ID / EN toggle** | Switch UI language |
| **Reload button** | Refresh quest list if new quests don't appear |
| **Help button** | Open the usage guide |
| **Minimize button** | Collapse the panel back to just the launcher |

## File Structure

```
DisQuest-release/
├── manifest.json              # Extension manifest (MV3)
├── background.js              # Service worker — script injection
├── quest-home.js              # Content script — UI widget (858 lines)
├── quest-code.js              # Quest logic — webpack hooks + API calls
├── user-agent-override.js     # UA spoofing in MAIN world
├── rules.json                 # DNR rules for UA header modification
└── assets/
    ├── disquest-logo.png      # Extension logo
    ├── icon16.png             # 16x16 toolbar icon
    ├── icon32.png             # 32x32 toolbar icon
    ├── icon48.png             # 48x48 toolbar icon
    └── icon128.png            # 128x128 store icon
```

## Technical Details

- **Manifest V3** with `declarativeNetRequestWithHostAccess`, `scripting`, and `activeTab` permissions
- **Host permissions**: `https://*.discord.com/*` (including canary)
- **Content scripts** run on `document_idle` (UI) and `document_start` (UA override)
- **Quest code** injected into `MAIN` world via `chrome.scripting.executeScript` to access Discord's webpack modules
- **Communication** between quest-code and UI via `window.postMessage` with prefix `DISCORD_QUEST_COMPLETER`
- **Position persistence** via `localStorage` key `disquestWidgetPosition`
- **Language persistence** via `localStorage` key `disquestLanguage`

## Requirements

- Google Chrome or any Chromium-based browser (Edge, Brave, etc.)
- A Discord account with active quests
- Quests must be **accepted/enrolled** in Discord before running

## Credits

- Based on [amia's Discord quest gist](https://gist.github.com/aamiaa/204cd9d42013ded9faf646fae7f89fbb)
- UI theme inspired by retro arcade pixel art
- Discord.js webpack module patterns

## License

MIT — See [LICENSE](LICENSE) for details.
