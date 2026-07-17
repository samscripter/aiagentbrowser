# AI Browser Agent

A Chrome extension that lets you control your browser using natural language. Powered by OpenRouter AI models, it understands what you want to do and executes the actions on the current page.

## Demo

Tell the agent what to do in plain English — it handles the rest:

> *"Fill this form with my details"*
> *"Search Google for the latest news on AI"*
> *"Find all email addresses on this page"*
> *"Click Login and enter my credentials"*
> *"Scroll down and read the article content"*

## Features

- **Natural Language Control** — Describe what you want, the AI plans and executes the actions
- **Action Execution** — Clicks, types, selects, scrolls, navigates, reads page content, extracts data
- **Page Awareness** — Automatically detects forms, buttons, inputs, links, and other interactive elements
- **Streaming AI Responses** — See the AI's thinking in real time (optional)
- **Session History** — All conversations are saved; switch between sessions
- **Plan Confirmation** — Review the action plan before execution (optional auto-confirm)
- **Dark / Light / System Theme** — Matches your preference
- **Multiple AI Models** — Choose from any OpenRouter-compatible model
- **Data Extraction** — Extract tables, links, and structured data from pages
- **Keyboard Shortcuts** — Enter to send, Shift+Enter for newline

## How It Works

1. The content script runs on every page, building a structured snapshot of interactive elements (forms, buttons, inputs, links)
2. When you send a message, the extension captures the page context and sends it to an AI model via OpenRouter
3. The AI analyzes the page structure and your request, then generates a JSON action plan
4. The extension executes each action on the page — clicking, typing, navigating, etc.
5. Results are shown in the chat; the AI can retry failed actions with a different approach

## Installation

### From Source

```bash
# Clone the repository
git clone https://github.com/yourusername/ai-browser-agent.git
cd ai-browser-agent

# Install dependencies
npm install

# Build the extension
npm run build

# Load in Chrome
# 1. Open chrome://extensions/
# 2. Enable "Developer mode" (toggle in top-right)
# 3. Click "Load unpacked"
# 4. Select the dist/ folder
```

### Development

```bash
npm run dev
```

This starts Vite in watch mode. The extension auto-rebuilds on changes. After rebuilding, reload the extension in `chrome://extensions/` and refresh any open tabs.

## Usage

1. Click the extension icon in the toolbar, then click **Open Side Panel**
2. The side panel opens on the right side of the browser
3. Type what you want to do and press Enter
4. Review the AI's action plan (if auto-confirm is off)
5. Watch as the agent performs actions on the page

### Example Commands

| You say | What happens |
|---|---|
| "Search for best restaurants" | Navigates to Google, types query, clicks search |
| "Fill this form" | Fills all form fields with appropriate data |
| "Click the login button" | Finds and clicks the login/submit button |
| "Read the main article" | Extracts and shows the page's text content |
| "Scroll down" | Scrolls the page down |
| "Extract all links" | Lists all links found on the page |
| "Go to example.com" | Navigates the active tab to the URL |

## Configuration

Click the gear icon in the side panel header to open settings:

- **API Key** — Your OpenRouter API key (required). Get one at [openrouter.ai/keys](https://openrouter.ai/keys)
- **Model** — The AI model to use (default: `openai/gpt-4o-mini`)
- **Temperature** — Controls randomness (0.0 = deterministic, 1.0 = creative)
- **Max Tokens** — Maximum response length
- **Streaming** — Toggle real-time streaming of AI responses
- **Auto-confirm** — Execute action plans without manual confirmation
- **Theme** — Light, Dark, or System default

## Architecture

```
src/
├── background/       # Service worker — tab management, messaging
│   └── index.ts
├── components/       # React UI components
│   ├── Chat.tsx           # Main chat interface
│   ├── Message.tsx        # Individual message bubble
│   ├── PlanConfirmation.tsx  # Action plan review UI
│   ├── ModelSelector.tsx  # Model picker dropdown
│   ├── Settings.tsx       # Settings modal
│   ├── Sidebar.tsx        # Session list sidebar
│   └── ActionTimeline.tsx # Action execution timeline
├── content/          # Content script — page analysis & action execution
│   └── index.ts
├── hooks/            # React hooks
│   ├── useChat.ts         # Chat logic, AI calls, action execution
│   ├── usePageContext.ts  # Tracks current page URL/title
│   ├── useSettings.ts     # Settings management
│   └── useTheme.ts        # Theme switching
├── memory/           # Session persistence via chrome.storage
│   └── index.ts
├── popup/            # Popup UI (shown on toolbar icon click)
│   ├── App.tsx
│   ├── index.html
│   └── main.tsx
├── services/         # API and storage services
│   ├── openrouter.ts     # OpenRouter API client
│   ├── cache.ts          # In-memory cache
│   └── storage.ts        # chrome.storage wrapper
├── sidepanel/        # Side panel UI (main interface)
│   ├── App.tsx
│   ├── index.html
│   └── main.tsx
├── types/            # TypeScript type definitions
│   ├── index.ts
│   └── settings.ts
├── utils/            # Utilities
│   ├── dom.ts            # DOM analysis, selector generation
│   └── format.ts         # Formatting helpers
├── zustand/          # State management
│   └── store.ts
└── styles/           # Tailwind CSS styles
    └── index.css
```

### Key Flows

**Page Context Capture:** The content script (`content/index.ts`) uses a `MutationObserver` to continuously track the page DOM. It builds a structured list of all interactive elements with their CSS selectors, attributes, labels, and positions.

**AI Planning:** When you send a message, the extension captures the current page context and sends it to OpenRouter with a system prompt that instructs the AI to respond with a JSON action plan.

**Action Execution:** The AI's plan is parsed and each action is executed sequentially via `chrome.scripting.executeScript` (for DOM actions like click/type) or `chrome.tabs.update` (for navigation). Results are fed back to the chat.

## Tech Stack

- **React 18** — UI framework
- **TypeScript** — Type safety
- **Vite** — Build tool
- **Tailwind CSS** — Styling
- **Zustand** — State management
- **OpenRouter API** — AI model access
- **Chrome Extension APIs** — scripting, tabs, storage, sidePanel

## Permissions

| Permission | Reason |
|---|---|
| `activeTab` | Access the currently active tab for action execution |
| `scripting` | Inject scripts to click, type, read pages |
| `storage` | Save sessions, settings, and page context |
| `sidePanel` | Open the AI chat interface in Chrome's side panel |
| `tabs` | Navigate tabs, query tab information |
| `<all_urls>` | Content script injection on all websites |
| `https://openrouter.ai/*` | API calls to OpenRouter |

## Privacy

- The extension only sends page content (text and element structure) to OpenRouter when you send a message
- Your API key is stored locally in `chrome.storage.local`
- No data is collected or sent to any server other than OpenRouter
- Session history is stored locally on your machine
- You can clear all data by removing the extension

## Limitations

- The AI may occasionally generate incorrect CSS selectors or action plans
- Some dynamic single-page apps may not expose all interactive elements
- File uploads and native OS dialogs cannot be automated
- CAPTCHAs and authentication challenges require manual interaction
- Performance depends on the AI model's latency and accuracy

## License

MIT
