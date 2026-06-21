# Quip — Unified AI Desktop Workspace Browser

Quip is a secure, fast, and customizable desktop application that aggregates multiple AI chat services (ChatGPT, Claude, Gemini, Perplexity) into a single unified dashboard. Built with **Electron** and **React (Vite)**, it provides a "Pure Custom UI" that interacts with isolated, sandboxed background browser instances.

---

## Key Features

1. **Pure Custom UI**: A unified VS-Code/Discord-like interface built entirely in React, eliminating the visual clutter of individual AI websites.
2. **First-Class Session Isolation**: Keeps cookies, local storage, indexDB, and caches strictly isolated per provider using Electron's partition system (`persist:chatgpt`, `persist:claude`, etc.).
3. **No API Keys Required**: Integrates webviews that run in the background. Users sign in once via embedded browser windows, and the app communicates with the service natively.
4. **Fetch/XHR Network Interception**: Injects scripts into the page main context to capture official JSON API responses, syncing message trees and conversation lists with a local database in high fidelity.
5. **DOM Injection & Automation**: Sends messages by setting native properties and dispatching React input events on the page, bypassing bot detection and Cloudflare challenges.
6. **Comparison Split View**: Compare responses from two AI providers side-by-side using a single prompt input.
7. **Local Memory Layer**: Add global instructions or context rules (e.g. project paths, preferences) that can be quick-injected into the prompt using the `Inject Context` tool or automatically appended to all outbound prompts.
8. **Settings & Backup**: Toggle themes (dark/light), select custom accent colors, clear cookies/cache for individual partitions, and import/export application data (settings, memory, chats) in JSON format.

---

## Project Structure

```
proud-pythagoras/
├── package.json               # Scripts and dependencies (Electron, React, Vite)
├── vite.config.js             # Vite configuration with relative assets paths
├── index.html                 # Entry point for Vite/Electron window
├── electron/
│   ├── main.js                # Electron main process (lifecycle, IPC database handlers)
│   ├── preload.js             # Preload script for secure IPC exposure to frontend
│   └── preload-provider.js    # Preload script injected into AI guest webviews (network capture & DOM automation)
└── src/
    ├── main.jsx               # React entry mount
    ├── App.jsx                # Global state coordinator (WS, theme, shortcuts, layout)
    ├── index.css              # Custom themes, scrollbars, and core styles
    ├── services/
    │   └── db.js              # Database client wrapper for IPC operations with LocalStorage fallback
    ├── components/
    │   ├── Sidebar.jsx        # Workspace list and provider selector
    │   ├── ChatList.jsx       # Chat list for the active provider with search/pinning/tags
    │   ├── ChatArea.jsx       # Custom messaging panel, splits, and login overlays
    │   ├── MemoryPanel.jsx    # Right side panel for saving facts
    │   ├── SettingsModal.jsx  # Personalization, backup, and shortcut settings
    │   └── MarkdownRenderer.jsx # Bullet list, code highlighting, and copy helper
    └── styles/
        ├── Layout.css         # Grid splits and layout structures
        ├── Sidebar.css        # Styles for badges, lists, search input
        ├── Chat.css           # Custom messaging bubbles, composers, stream indicators
        └── UIComponents.css   # Modals, toggles, memory panels
```

---

## Architecture Flow

### 1. Data Sync (Webview -> Local DB -> React)
```mermaid
sequenceDiagram
    participant Webview as ChatGPT Website (Guest)
    participant Preload as Preload Provider Script
    participant Host as React App (Host)
    participant DB as Local Database (JSON files)

    Webview->>Preload: Fetches backend-api/conversations (JSON response)
    Note over Preload: Intercepts via overridden window.fetch
    Preload->>Host: ipcRenderer.sendToHost('provider-network-data', payload)
    Host->>DB: dbService.saveChats(chats)
    Host->>Host: Update React State & Render Chat List
```

### 2. Message Submission & Streaming
```mermaid
sequenceDiagram
    participant Host as React App (Host)
    participant Preload as Preload Provider Script
    participant Webview as ChatGPT Website (Guest)

    Host->>Host: User types prompt & clicks send
    Host->>Preload: webview.send('send-prompt', { text })
    Note over Preload: Injects text into prompt-textarea
    Note over Preload: Dispatches React input/change events
    Preload->>Webview: Clicks Submit button
    Preload->>Preload: Starts DOM MutationObserver
    Webview->>Preload: Text starts generating (DOM updates)
    Preload->>Host: ipcRenderer.sendToHost('response-chunk', { text, isDone })
    Host->>Host: Render text chunk streaming in real-time
```

---

## Keyboard Shortcuts

- **Ctrl + F**: Search across all local conversations
- **Ctrl + N**: Reset chat state / create new conversation
- **Ctrl + B**: Collapse / expand the chat list panel
- **Ctrl + D**: Toggle split-screen comparison mode

---

## Setup & Installation

### Prerequisites

Ensure you have **Node.js** (v18+) and **npm** installed.

### Steps

1. Clone or copy this workspace to your system.
2. In the project root folder, install the packages:
   ```bash
   npm install
   ```
3. Run the development environment:
   ```bash
   npm run dev
   ```
   *This command uses `concurrently` to start the Vite dev server on port `5173`, waits for it to become active, and then launches the Electron shell.*

4. Build the application for production:
   ```bash
   npm run build
   ```
   *This builds the compiled static bundle into the `dist/` directory, which is ready to be loaded by Electron.*

---

## Security & Privacy Design

- **Sandbox partitions**: Every webview partition is isolated. ChatGPT cookies cannot be read by Claude, and vice-versa.
- **Local First**: All conversation transcripts, memory facts, and settings are saved locally inside your user data directory (`%APPDATA%/quip-desktop` on Windows).
- **Secure IPC Bridge**: No raw Node.js API or `remote` module is exposed to the frontend. All filesystem and app operations go through a secure `contextBridge` with validated parameters in the main process.
