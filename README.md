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
- **AI-Optimized Reports**: Markdown-formatted reports perfect for pasting into AI coding tools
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
2. **Optional**: Check "Current Tab Only" to restrict tracking to just the active tab
3. Click the **"Start Session"** button
4. The session status will show "Active" in green with a pulsing indicator
5. Navigate to the website or application you want to test

### During the Session

- All user actions (clicks, inputs, navigation) are automatically tracked
- Console errors, warnings, and logs are captured in real-time
- Network errors are captured with full request/response data
- Counters update live in the popup:
  - **Actions**: Total user actions recorded
  - **Console**: JavaScript errors captured
  - **Network**: Failed HTTP requests

### Capturing Screenshots

- Click the **"Capture Screenshot"** button to save the current page state
- Screenshots appear as thumbnails in the gallery
- Click any thumbnail to copy the full-resolution image to clipboard
- Paste the image into your AI coding tool for visual context

### Ending and Reviewing

1. Click **"Stop Session"** to pause recording (keeps data)
2. Or click **"Clear Session"** to reset everything

### Generating Reports

1. **Filter the Report** (optional):
   - **All Events**: Shows everything (default)
   - **Errors Only**: Shows only console and network errors
   - **Actions Only**: Shows only user actions

2. **Export Options**:
   - **Copy for AI**: Copies AI-optimized markdown report (best for pasting into AI tools)
   - **Copy Report**: Copies standard formatted text report to clipboard
   - **Export JSON**: Downloads a JSON file with all event data

### Example AI-Optimized Report Output

```markdown
# Debug Session Report

**Session:** 21:15:30 • 3 minutes 45 seconds • http://localhost:3000/

**Captured:** 8 actions, 2 errors, 1 network errors, 2 screenshots

---

## Timeline

**[21:15:30] PAGE LOAD**
→ Page: http://localhost:3000/

**[21:15:33] 📸 SCREENSHOT CAPTURED**
→ Click thumbnail in extension to copy image to clipboard

**[21:15:35] CLICKED BUTTON**
→ "Login"
→ Page: http://localhost:3000/

**[21:15:40] PAGE NAVIGATION**
→ From: http://localhost:3000/
→ To: http://localhost:3000/dashboard

**[21:15:42] 🌐 NETWORK ERROR**
→ GET http://localhost:3000/api/user
→ Status: 404 - Not Found
→ Duration: 125ms

**Request:**
```json
{
  "headers": {
    "Content-Type": "application/json"
  }
}
```

**Response:**
```json
{
  "error": "User not found"
}
```

**[21:15:50] ⚠️ CONSOLE ERROR**
→ Uncaught TypeError: Cannot read property 'map' of undefined
→ Source: profile.js:142

<details>
<summary>DOM Snapshot</summary>

```html
<div class="user-profile">
  <div class="profile-header">...</div>
</div>
```

**Computed Styles:**
```json
{
  "display": "block",
  "visibility": "visible",
  "opacity": "1"
}
```
</details>

---

*Generated by Vibe Logger*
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

1. **AI-Assisted Debugging**: Capture complete context (actions, errors, screenshots, DOM state) and paste into AI coding tools for faster debugging
2. **Bug Reproduction**: Capture exact steps that led to an error with full network/console data
3. **QA Testing**: Document test scenarios with automatic action logging and visual proof
4. **Developer Debugging**: See the sequence of events before a crash with DOM snapshots
5. **Client Communication**: Share clear reproduction steps with developers including screenshots
6. **Training**: Create step-by-step guides from real user sessions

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
