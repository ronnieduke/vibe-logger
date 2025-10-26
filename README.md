# Vibe Logger

A Chrome extension that captures console and network errors during testing sessions AND records all user actions (page navigation, clicks, inputs, etc.) to document exact steps for bug reproduction.

## Features

- **Session Management**: Start/stop error collection sessions with one click
- **Console Error Capture**: Captures JavaScript errors, uncaught exceptions, and promise rejections
- **Console Log Tracking**: Captures console.log/info/warn with intelligent depth limiting
- **Network Error Capture**: Tracks failed HTTP requests with full request/response data (400-599)
- **User Action Recording**: Tracks page loads, clicks, inputs, form submissions, and DOM changes
- **Screenshot Capture**: Manual screenshot capture with thumbnail gallery and clipboard copy
- **DOM Snapshots**: Automatic DOM state capture on errors with computed styles and element info
- **AI-Optimized Reports**: Markdown-formatted reports perfect for pasting into Claude Code
- **Report Generation**: Creates chronological, formatted reports with filtering options
- **Export Options**: Copy as formatted text, AI report, or export as JSON
- **Real-time Counters**: Live updates of actions and errors during the session
- **Tab-Specific Tracking**: Optionally restrict tracking to only the current tab
- **SPA Support**: Works with single-page applications using client-side routing
- **Privacy-Safe**: Auto-redacts sensitive data (passwords, tokens, API keys)

## Installation

### Method 1: Load as Unpacked Extension (Development Mode)

1. **Download/Clone this repository**
   ```bash
   git clone <repository-url>
   cd chrome-debugger
   ```

2. **Open Chrome Extensions Page**
   - Open Chrome browser
   - Navigate to `chrome://extensions/`
   - Or click the three-dot menu → Extensions → Manage Extensions

3. **Enable Developer Mode**
   - Toggle the "Developer mode" switch in the top-right corner

4. **Load the Extension**
   - Click "Load unpacked" button
   - Select the `chrome-debugger` folder (the one containing `manifest.json`)

5. **Verify Installation**
   - You should see "Vibe Logger" in your extensions list
   - Pin the extension to your toolbar for easy access (click the puzzle icon, then pin)

### Creating Extension Icons (Optional)

The extension references icon files in an `icons/` folder. If you want custom icons, create three PNG files:
- `icons/icon16.png` (16x16px)
- `icons/icon48.png` (48x48px)
- `icons/icon128.png` (128x128px)

Or you can remove the icon references from `manifest.json` to use Chrome's default icon.

## Usage

### Starting a Session

1. Click the extension icon in your Chrome toolbar
2. Click the **"Start Session"** button
3. The session status will show "Active" in green
4. Navigate to the website or application you want to test

### During the Session

- All user actions (clicks, inputs, navigation) are automatically tracked
- Console errors and network errors are captured in real-time
- Counters update live in the popup:
  - **Actions**: Total user actions recorded
  - **Console Errors**: JavaScript errors captured
  - **Network Errors**: Failed HTTP requests

### Ending and Reviewing

1. Click **"Stop Session"** to pause recording (keeps data)
2. Or click **"Clear Session"** to reset everything

### Generating Reports

1. **Filter the Report** (optional):
   - **All Events**: Shows everything (default)
   - **Errors Only**: Shows only console and network errors
   - **Actions Only**: Shows only user actions

2. **Export Options**:
   - **Copy Report (Text)**: Copies formatted text report to clipboard
   - **Export JSON**: Downloads a JSON file with all event data

### Example Report Output

```
=== SESSION REPORT FOR DEBUGGING ===

Session Start: 2025-10-24T21:15:30Z
Session Duration: 3 minutes 45 seconds
Actions Recorded: 8
Console Errors: 2
Network Errors: 1

## STEP-BY-STEP REPRODUCTION:

1. [21:15:30] PAGE LOAD
   Page: http://localhost:3000/

2. [21:15:35] CLICKED BUTTON
   Element: "Login"
   Page: http://localhost:3000/

3. [21:15:40] PAGE NAVIGATION
   From: http://localhost:3000/
   To: http://localhost:3000/dashboard

4. [21:15:42] NETWORK ERROR ⚠️
   URL: http://localhost:3000/api/user
   Method: GET
   Status: 404 - Not Found

5. [21:15:50] CONSOLE ERROR ⚠️
   Message: Uncaught TypeError: Cannot read property 'map' of undefined
   Source: profile.js:142
   Page: http://localhost:3000/profile

## ERROR SUMMARY:

CONSOLE ERRORS (1):
1. Uncaught TypeError: Cannot read property 'map' of undefined
   - Source: profile.js:142
   - Page: http://localhost:3000/profile
   - Time: 21:16:06

NETWORK ERRORS (1):
1. GET http://localhost:3000/api/user
   - Status: 404 - Not Found
   - Time: 21:15:42

=== END REPORT ===
```

## How It Works

### Architecture

- **Background Service Worker** (`background/background.js`): Monitors network requests using Chrome's webRequest API
- **Content Script** (`content/content.js`): Tracks user actions and DOM changes on web pages
- **Injected Script** (`scripts/injected.js`): Runs in page context to intercept console errors
- **Popup UI** (`popup/*`): Provides controls and displays real-time counters

### What Gets Tracked

**User Actions:**
- Page loads and URL changes
- Button and link clicks (with element description)
- Form input changes (field name only, NOT values)
- Form submissions
- Select/dropdown changes (with selected option)
- Modal openings/closings
- Loading indicator appearances

**Errors:**
- `console.error()` messages with DOM snapshots
- `console.log()`, `console.info()`, `console.warn()` messages
- Uncaught JavaScript exceptions with stack traces
- Unhandled promise rejections
- Failed HTTP requests with full request/response payloads
- HTTP error responses (status codes 400-599)

**Visual Context:**
- Manual screenshot capture
- Thumbnail gallery with click-to-copy
- DOM snapshots on errors (HTML, computed styles, element bounds)

### Privacy & Security

- **Input values are NEVER captured** - only field identifiers
- **Sensitive data auto-redacted** - passwords, tokens, API keys, etc. replaced with `[REDACTED]`
- **All data stays local** - stored in Chrome's local storage
- **No external servers** - everything runs locally
- **Tab isolation available** - track only the current tab if desired

## Troubleshooting

### Extension doesn't appear
- Make sure Developer Mode is enabled in `chrome://extensions/`
- Check that you loaded the correct folder containing `manifest.json`

### Errors not being captured
- Make sure the session is **Active** (green status)
- Check that the extension has permissions for the website
- Some sites with strict Content Security Policy may block the extension

### Network errors not showing
- The webRequest API requires "host_permissions" for the site
- Try reloading the page after starting the session

### Counters not updating
- Click the extension icon to open the popup - counters update every second
- If still not updating, try stopping and restarting the session

### Actions not being tracked
- Make sure you started the session BEFORE performing actions
- Check the browser console for any extension errors

## Use Cases

1. **Bug Reproduction**: Capture exact steps that led to an error
2. **QA Testing**: Document test scenarios with automatic action logging
3. **Developer Debugging**: See the sequence of events before a crash
4. **Client Communication**: Share clear reproduction steps with developers
5. **Training**: Create step-by-step guides from real user sessions

## Limitations

- Does not capture video (screenshots supported)
- Does not work on Chrome internal pages (`chrome://`, `chrome-extension://`)
- Cannot capture errors in iframes from different origins
- Some third-party scripts may prevent action tracking
- Network errors for CORS-blocked requests may not include full details

## Development

### File Structure

```
chrome-debugger/
├── manifest.json              # Extension configuration
├── background/
│   └── background.js         # Service worker for network monitoring
├── content/
│   └── content.js            # User action tracking
├── scripts/
│   └── injected.js           # Page-context error capture
├── popup/
│   ├── popup.html            # Extension UI
│   ├── popup.css             # Styling
│   └── popup.js              # UI logic and report generation
└── README.md                 # This file
```

### Technologies Used

- **Manifest V3** - Latest Chrome extension format
- **Chrome Storage API** - For session data persistence
- **Chrome WebRequest API** - For network error monitoring
- **MutationObserver** - For DOM change tracking
- **History API monitoring** - For SPA navigation tracking

## License

This project is provided as-is for personal and commercial use.

## Support

For issues, questions, or feature requests, please create an issue in the repository.
