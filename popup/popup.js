// Popup script for UI logic and report generation

// DOM elements
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const clearBtn = document.getElementById('clearBtn');
const trackCurrentTabOnlyCheckbox = document.getElementById('trackCurrentTabOnly');
const sessionStatus = document.getElementById('sessionStatus');
const sessionDuration = document.getElementById('sessionDuration');
const statusPulse = document.getElementById('statusPulse');
const trackingTabInfo = document.getElementById('trackingTabInfo');
const trackingTabUrl = document.getElementById('trackingTabUrl');
const actionCount = document.getElementById('actionCount');
const consoleErrorCount = document.getElementById('consoleErrorCount');
const networkErrorCount = document.getElementById('networkErrorCount');
const captureScreenshotBtn = document.getElementById('captureScreenshotBtn');
const screenshotGallery = document.getElementById('screenshotGallery');
const copyAIReportBtn = document.getElementById('copyAIReportBtn');
const copyReportBtn = document.getElementById('copyReportBtn');
const exportJsonBtn = document.getElementById('exportJsonBtn');
const filterSelect = document.getElementById('filterSelect');
const message = document.getElementById('message');

let sessionStartTime = null;
let durationInterval = null;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  loadSessionData();
  setupEventListeners();
  startAutoRefresh();
});

// Setup event listeners
function setupEventListeners() {
  startBtn.addEventListener('click', startSession);
  stopBtn.addEventListener('click', stopSession);
  clearBtn.addEventListener('click', clearSession);
  captureScreenshotBtn.addEventListener('click', captureScreenshot);
  copyAIReportBtn.addEventListener('click', copyAIReport);
  copyReportBtn.addEventListener('click', copyReport);
  exportJsonBtn.addEventListener('click', exportJson);
}

// Start session
async function startSession() {
  const trackCurrentTabOnly = trackCurrentTabOnlyCheckbox.checked;

  // Get current active tab
  const [currentTab] = await chrome.tabs.query({ active: true, currentWindow: true });

  const sessionData = {
    sessionActive: true,
    sessionStart: new Date().toISOString(),
    events: [],
    trackCurrentTabOnly: trackCurrentTabOnly
  };

  // If tracking current tab only, store tab info
  if (trackCurrentTabOnly && currentTab) {
    sessionData.sessionTabId = currentTab.id;
    sessionData.sessionTabUrl = currentTab.url;
    sessionData.sessionTabTitle = currentTab.title;
  } else {
    sessionData.sessionTabId = null;
    sessionData.sessionTabUrl = null;
    sessionData.sessionTabTitle = null;
  }

  await chrome.storage.local.set(sessionData);

  const mode = trackCurrentTabOnly ? 'on current tab' : 'on all tabs';
  showMessage(`Session started ${mode}`);
  loadSessionData();
}

// Stop session
async function stopSession() {
  await chrome.storage.local.set({ sessionActive: false });
  showMessage('Session stopped');
  loadSessionData();
}

// Clear session
async function clearSession() {
  await chrome.storage.local.set({
    sessionActive: false,
    sessionStart: null,
    events: [],
    trackCurrentTabOnly: false,
    sessionTabId: null,
    sessionTabUrl: null,
    sessionTabTitle: null
  });

  showMessage('Session cleared');
  loadSessionData();
}

// Load session data
async function loadSessionData() {
  const data = await chrome.storage.local.get([
    'sessionActive',
    'sessionStart',
    'events',
    'trackCurrentTabOnly',
    'sessionTabId',
    'sessionTabUrl',
    'sessionTabTitle'
  ]);

  const isActive = data.sessionActive || false;
  sessionStartTime = data.sessionStart ? new Date(data.sessionStart) : null;
  const events = data.events || [];
  const trackCurrentTabOnly = data.trackCurrentTabOnly || false;
  const sessionTabUrl = data.sessionTabUrl;

  // Update UI
  updateSessionStatus(isActive);
  updateCounters(events);
  updateDuration();
  updateTabTracking(trackCurrentTabOnly, sessionTabUrl, isActive);
  updateScreenshotGallery(events);
}

// Update session status
function updateSessionStatus(isActive) {
  if (isActive) {
    sessionStatus.textContent = 'Active';
    sessionStatus.style.color = '#10B981';
    startBtn.disabled = true;
    stopBtn.disabled = false;

    // Show pulse indicator
    if (statusPulse) {
      statusPulse.style.display = 'block';
    }

    // Start duration timer
    if (!durationInterval) {
      durationInterval = setInterval(updateDuration, 1000);
    }
  } else {
    sessionStatus.textContent = 'Inactive';
    sessionStatus.style.color = '#9CA3AF';
    startBtn.disabled = false;
    stopBtn.disabled = true;

    // Hide pulse indicator
    if (statusPulse) {
      statusPulse.style.display = 'none';
    }

    // Stop duration timer
    if (durationInterval) {
      clearInterval(durationInterval);
      durationInterval = null;
    }
  }
}

// Update duration
function updateDuration() {
  if (!sessionStartTime) {
    sessionDuration.textContent = '-';
    return;
  }

  const now = new Date();
  const diff = now - sessionStartTime;
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    sessionDuration.textContent = `${hours}h ${minutes % 60}m ${seconds % 60}s`;
  } else if (minutes > 0) {
    sessionDuration.textContent = `${minutes}m ${seconds % 60}s`;
  } else {
    sessionDuration.textContent = `${seconds}s`;
  }
}

// Update counters
function updateCounters(events) {
  let actions = 0;
  let consoleErrors = 0;
  let networkErrors = 0;

  events.forEach(event => {
    if (event.type === 'action') {
      actions++;
    } else if (event.type === 'consoleError') {
      consoleErrors++;
    } else if (event.type === 'networkError') {
      networkErrors++;
    }
  });

  actionCount.textContent = actions;
  consoleErrorCount.textContent = consoleErrors;
  networkErrorCount.textContent = networkErrors;
}

// Update tab tracking display and visual indicators
function updateTabTracking(trackCurrentTabOnly, sessionTabUrl, isActive) {
  if (trackCurrentTabOnly && sessionTabUrl && isActive) {
    // Show tracking info
    trackingTabInfo.style.display = 'flex';

    // Format URL for display (remove protocol, truncate if needed)
    let displayUrl = sessionTabUrl.replace(/^https?:\/\//, '');
    if (displayUrl.length > 35) {
      displayUrl = displayUrl.substring(0, 35) + '...';
    }
    trackingTabUrl.textContent = displayUrl;
    trackingTabUrl.title = sessionTabUrl; // Full URL on hover

    // Add visual indicator to start button
    startBtn.classList.add('tab-restricted');
  } else {
    // Hide tracking info
    trackingTabInfo.style.display = 'none';
    trackingTabUrl.textContent = '-';

    // Remove visual indicator
    startBtn.classList.remove('tab-restricted');
  }
}

// Auto-refresh counters
function startAutoRefresh() {
  setInterval(loadSessionData, 1000);
}

// Copy report to clipboard
async function copyReport() {
  const filter = filterSelect.value;
  const report = await generateReport(filter);

  try {
    await navigator.clipboard.writeText(report);
    showMessage('Report copied to clipboard!');
  } catch (err) {
    showMessage('Failed to copy report', 'error');
    console.error('Copy failed:', err);
  }
}

// Export as JSON
async function exportJson() {
  const filter = filterSelect.value;
  const data = await chrome.storage.local.get(['sessionStart', 'events']);

  let events = data.events || [];

  // Apply filter
  if (filter === 'errors') {
    events = events.filter(e => e.type === 'consoleError' || e.type === 'networkError');
  } else if (filter === 'actions') {
    events = events.filter(e => e.type === 'action');
  }

  const exportData = {
    sessionStart: data.sessionStart,
    sessionDuration: sessionStartTime ? formatDuration(new Date() - sessionStartTime) : null,
    totalEvents: events.length,
    events: events
  };

  const json = JSON.stringify(exportData, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = `error-log-${new Date().toISOString()}.json`;
  a.click();

  URL.revokeObjectURL(url);
  showMessage('JSON exported successfully!');
}

// Generate report
async function generateReport(filter = 'all') {
  const data = await chrome.storage.local.get(['sessionStart', 'events']);

  const sessionStart = data.sessionStart ? new Date(data.sessionStart) : null;
  let events = data.events || [];

  // Apply filter
  if (filter === 'errors') {
    events = events.filter(e => e.type === 'consoleError' || e.type === 'networkError');
  } else if (filter === 'actions') {
    events = events.filter(e => e.type === 'action');
  }

  // Sort by timestamp
  events.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

  // Count errors
  const consoleErrors = events.filter(e => e.type === 'consoleError');
  const networkErrors = events.filter(e => e.type === 'networkError');
  const actions = events.filter(e => e.type === 'action');

  let report = '';

  // Header
  report += '=== SESSION REPORT FOR DEBUGGING ===\n\n';

  // Session metadata
  if (sessionStart) {
    report += `Session Start: ${sessionStart.toISOString()}\n`;
    const duration = new Date() - sessionStart;
    report += `Session Duration: ${formatDuration(duration)}\n`;
  }
  report += `Actions Recorded: ${actions.length}\n`;
  report += `Console Errors: ${consoleErrors.length}\n`;
  report += `Network Errors: ${networkErrors.length}\n`;
  report += '\n';

  // Step-by-step reproduction
  report += '## STEP-BY-STEP REPRODUCTION:\n\n';

  events.forEach((event, index) => {
    const time = new Date(event.timestamp).toLocaleTimeString('en-US', { hour12: false });

    if (event.type === 'action') {
      report += formatActionEvent(index + 1, time, event.data);
    } else if (event.type === 'consoleError') {
      report += formatConsoleError(index + 1, time, event.data);
    } else if (event.type === 'networkError') {
      report += formatNetworkError(index + 1, time, event.data);
    }
  });

  // Error summary (only if not filtered to actions only)
  if (filter !== 'actions' && (consoleErrors.length > 0 || networkErrors.length > 0)) {
    report += '\n## ERROR SUMMARY:\n\n';

    if (consoleErrors.length > 0) {
      report += `CONSOLE ERRORS (${consoleErrors.length}):\n`;
      consoleErrors.forEach((event, index) => {
        const time = new Date(event.timestamp).toLocaleTimeString('en-US', { hour12: false });
        report += `${index + 1}. ${event.data.message}\n`;
        report += `   - Source: ${event.data.source}\n`;
        report += `   - Page: ${event.data.url}\n`;
        report += `   - Time: ${time}\n\n`;
      });
    }

    if (networkErrors.length > 0) {
      report += `NETWORK ERRORS (${networkErrors.length}):\n`;
      networkErrors.forEach((event, index) => {
        const time = new Date(event.timestamp).toLocaleTimeString('en-US', { hour12: false });
        report += `${index + 1}. ${event.data.method} ${event.data.url}\n`;

        if (event.data.statusCode === 0) {
          report += `   - Status: ${event.data.statusText || 'Connection Failed'}\n`;
          if (event.data.errorMessage) {
            report += `   - Error: ${event.data.errorMessage}\n`;
          }
        } else {
          const statusLine = event.data.statusLine || `${event.data.statusCode} - ${event.data.statusText}`;
          report += `   - Status: ${statusLine}\n`;
        }

        if (event.data.duration !== undefined) {
          report += `   - Duration: ${event.data.duration}ms\n`;
        }

        if (event.data.responseBody) {
          const preview = typeof event.data.responseBody === 'object'
            ? JSON.stringify(event.data.responseBody).substring(0, 100)
            : String(event.data.responseBody).substring(0, 100);
          report += `   - Response: ${preview}${preview.length >= 100 ? '...' : ''}\n`;
        }

        report += `   - Time: ${time}\n\n`;
      });
    }
  }

  report += '=== END REPORT ===';

  return report;
}

// Format action event
function formatActionEvent(num, time, data) {
  let report = `${num}. [${time}] ${data.actionType}\n`;

  if (data.element) {
    if (data.element.description) {
      report += `   Element: ${data.element.description}\n`;
    }
    if (data.element.destination) {
      report += `   Destination: ${data.element.destination}\n`;
    }
    if (data.element.selectedValue) {
      report += `   Selected: ${data.element.selectedValue}\n`;
    }
  }

  if (data.fromUrl && data.url) {
    report += `   From: ${data.fromUrl}\n`;
    report += `   To: ${data.url}\n`;
  } else {
    report += `   Page: ${data.url}\n`;
  }

  report += '\n';
  return report;
}

// Format console error
function formatConsoleError(num, time, data) {
  let report = `${num}. [${time}] CONSOLE ERROR ⚠️\n`;
  report += `   Message: ${data.message}\n`;
  report += `   Source: ${data.source}\n`;
  report += `   Page: ${data.url}\n`;
  report += '\n';
  return report;
}

// Format network error
function formatNetworkError(num, time, data) {
  let report = `${num}. [${time}] NETWORK ERROR ⚠️\n`;
  report += `   URL: ${data.url}\n`;
  report += `   Method: ${data.method}\n`;

  // Status
  if (data.statusCode === 0) {
    report += `   Status: ${data.statusText || 'Connection Failed'}\n`;
    if (data.errorMessage) {
      report += `   Error: ${data.errorMessage}\n`;
    }
  } else {
    const statusLine = data.statusLine || `${data.statusCode} - ${data.statusText}`;
    report += `   Status: ${statusLine}\n`;
  }

  // Duration
  if (data.duration !== undefined) {
    report += `   Duration: ${data.duration}ms\n`;
  }

  // Request Headers
  if (data.requestHeaders && Object.keys(data.requestHeaders).length > 0) {
    report += '\n   REQUEST HEADERS:\n';
    Object.entries(data.requestHeaders).forEach(([key, value]) => {
      report += `     ${key}: ${value}\n`;
    });
  }

  // Request Body
  if (data.requestBody) {
    report += '\n   REQUEST BODY:\n';
    if (typeof data.requestBody === 'object') {
      report += `     ${JSON.stringify(data.requestBody, null, 2).split('\n').join('\n     ')}\n`;
    } else {
      const bodyStr = String(data.requestBody);
      const lines = bodyStr.split('\n');
      lines.forEach(line => {
        report += `     ${line}\n`;
      });
    }
  }

  // Response Headers
  if (data.responseHeaders && Object.keys(data.responseHeaders).length > 0) {
    report += '\n   RESPONSE HEADERS:\n';
    Object.entries(data.responseHeaders).forEach(([key, value]) => {
      report += `     ${key}: ${value}\n`;
    });
  }

  // Response Body
  if (data.responseBody) {
    report += '\n   RESPONSE BODY:\n';
    if (typeof data.responseBody === 'object') {
      report += `     ${JSON.stringify(data.responseBody, null, 2).split('\n').join('\n     ')}\n`;
    } else {
      const bodyStr = String(data.responseBody);
      const lines = bodyStr.split('\n');
      lines.forEach(line => {
        report += `     ${line}\n`;
      });
    }
  }

  report += '\n';
  return report;
}

// Format duration
function formatDuration(ms) {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours} hour${hours > 1 ? 's' : ''} ${minutes % 60} minute${minutes % 60 !== 1 ? 's' : ''}`;
  } else if (minutes > 0) {
    return `${minutes} minute${minutes > 1 ? 's' : ''} ${seconds % 60} second${seconds % 60 !== 1 ? 's' : ''}`;
  } else {
    return `${seconds} second${seconds !== 1 ? 's' : ''}`;
  }
}

// ========================================
// Screenshot Functionality
// ========================================

// Capture screenshot
async function captureScreenshot() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    // Capture the visible tab
    const dataUrl = await chrome.tabs.captureVisibleTab(null, { format: 'png' });

    // Generate thumbnail
    const thumbnail = await generateThumbnail(dataUrl);

    // Create screenshot event
    const screenshot = {
      type: 'screenshot',
      timestamp: new Date().toISOString(),
      data: {
        fullImage: dataUrl,
        thumbnail: thumbnail,
        description: 'User captured screenshot',
        url: tab.url,
        title: tab.title
      }
    };

    // Add to events
    const result = await chrome.storage.local.get(['events']);
    const events = result.events || [];
    events.push(screenshot);
    await chrome.storage.local.set({ events });

    showMessage('Screenshot captured!');
    loadSessionData();
  } catch (error) {
    showMessage('Failed to capture screenshot', 'error');
    console.error('Screenshot error:', error);
  }
}

// Generate thumbnail from full image
async function generateThumbnail(dataUrl, maxWidth = 150) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const scale = maxWidth / img.width;
      canvas.width = maxWidth;
      canvas.height = img.height * scale;

      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      resolve(canvas.toDataURL('image/png'));
    };
    img.src = dataUrl;
  });
}

// Update screenshot gallery
function updateScreenshotGallery(events) {
  const screenshots = events.filter(e => e.type === 'screenshot');

  if (screenshots.length === 0) {
    screenshotGallery.style.display = 'none';
    return;
  }

  screenshotGallery.style.display = 'grid';
  screenshotGallery.innerHTML = '';

  screenshots.forEach((screenshot, index) => {
    const thumb = document.createElement('div');
    thumb.className = 'screenshot-thumbnail';
    thumb.title = 'Click to copy full image to clipboard';

    const img = document.createElement('img');
    img.src = screenshot.data.thumbnail;
    img.alt = `Screenshot ${index + 1}`;

    const info = document.createElement('div');
    info.className = 'screenshot-info';
    const time = new Date(screenshot.timestamp).toLocaleTimeString('en-US', { hour12: false });
    info.textContent = time;

    thumb.appendChild(img);
    thumb.appendChild(info);

    // Click to copy full image
    thumb.addEventListener('click', () => copyImageToClipboard(screenshot.data.fullImage));

    screenshotGallery.appendChild(thumb);
  });
}

// Copy image to clipboard
async function copyImageToClipboard(dataUrl) {
  try {
    // Convert data URL to blob
    const response = await fetch(dataUrl);
    const blob = await response.blob();

    // Copy to clipboard
    await navigator.clipboard.write([
      new ClipboardItem({
        [blob.type]: blob
      })
    ]);

    showMessage('Screenshot copied to clipboard!');
  } catch (error) {
    showMessage('Failed to copy screenshot', 'error');
    console.error('Clipboard error:', error);
  }
}

// ========================================
// AI-Optimized Report Generation
// ========================================

// Copy AI-optimized report
async function copyAIReport() {
  const filter = filterSelect.value;
  const report = await generateAIReport(filter);

  try {
    await navigator.clipboard.writeText(report);
    showMessage('AI-optimized report copied!');
  } catch (err) {
    showMessage('Failed to copy report', 'error');
    console.error('Copy failed:', err);
  }
}

// Generate AI-optimized report
async function generateAIReport(filter = 'all') {
  const data = await chrome.storage.local.get(['sessionStart', 'events', 'sessionTabUrl']);

  const sessionStart = data.sessionStart ? new Date(data.sessionStart) : null;
  let events = data.events || [];

  // Apply filter
  if (filter === 'errors') {
    events = events.filter(e => e.type === 'consoleError' || e.type === 'networkError');
  } else if (filter === 'actions') {
    events = events.filter(e => e.type === 'action');
  }

  // Sort by timestamp
  events.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

  // Count event types
  const screenshots = events.filter(e => e.type === 'screenshot');
  const consoleErrors = events.filter(e => e.type === 'consoleError');
  const consoleLogs = events.filter(e => e.type === 'consoleLog');
  const networkErrors = events.filter(e => e.type === 'networkError');
  const actions = events.filter(e => e.type === 'action');

  let report = '# Debug Session Report\n\n';

  // Session metadata
  if (sessionStart) {
    const duration = new Date() - sessionStart;
    report += `**Session:** ${sessionStart.toLocaleTimeString()} • ${formatDuration(duration)}`;
    if (data.sessionTabUrl) {
      report += ` • ${data.sessionTabUrl}`;
    }
    report += '\n\n';
  }

  report += `**Captured:** ${actions.length} actions, ${consoleErrors.length} errors, ${networkErrors.length} network errors, ${screenshots.length} screenshots\n\n`;
  report += '---\n\n';

  // Timeline
  report += '## Timeline\n\n';

  events.forEach((event) => {
    const time = new Date(event.timestamp).toLocaleTimeString('en-US', { hour12: false });

    if (event.type === 'screenshot') {
      report += `**[${time}] 📸 SCREENSHOT CAPTURED**\n`;
      report += `→ Click thumbnail in extension to copy image to clipboard\n\n`;
    } else if (event.type === 'action') {
      report += `**[${time}] ${event.data.actionType}**\n`;
      if (event.data.element?.description) {
        report += `→ ${event.data.element.description}\n`;
      }
      if (event.data.fromUrl && event.data.url) {
        report += `→ From: ${event.data.fromUrl}\n`;
        report += `→ To: ${event.data.url}\n`;
      } else {
        report += `→ Page: ${event.data.url}\n`;
      }
      report += '\n';
    } else if (event.type === 'consoleError') {
      report += `**[${time}] ⚠️ CONSOLE ERROR**\n`;
      report += `→ ${event.data.message}\n`;
      report += `→ Source: ${event.data.source}\n`;

      if (event.data.domSnapshot) {
        report += '\n<details>\n<summary>DOM Snapshot</summary>\n\n';
        report += '```html\n' + event.data.domSnapshot.html + '\n```\n\n';
        if (event.data.domSnapshot.computedStyles) {
          report += '**Computed Styles:**\n```json\n';
          report += JSON.stringify(event.data.domSnapshot.computedStyles, null, 2);
          report += '\n```\n';
        }
        report += '</details>\n';
      }
      report += '\n';
    } else if (event.type === 'consoleLog') {
      report += `**[${time}] LOG (${event.data.level})**\n`;
      report += `→ ${event.data.message}\n\n`;
    } else if (event.type === 'networkError') {
      report += `**[${time}] 🌐 NETWORK ERROR**\n`;
      report += `→ ${event.data.method} ${event.data.url}\n`;
      report += `→ Status: ${event.data.statusLine}\n`;

      if (event.data.duration !== undefined) {
        report += `→ Duration: ${event.data.duration}ms\n`;
      }

      if (event.data.requestBody) {
        report += '\n**Request:**\n```json\n';
        report += typeof event.data.requestBody === 'object'
          ? JSON.stringify(event.data.requestBody, null, 2)
          : event.data.requestBody;
        report += '\n```\n';
      }

      if (event.data.responseBody) {
        report += '\n**Response:**\n```json\n';
        report += typeof event.data.responseBody === 'object'
          ? JSON.stringify(event.data.responseBody, null, 2)
          : event.data.responseBody;
        report += '\n```\n';
      }

      if (event.data.requestHeaders && Object.keys(event.data.requestHeaders).length > 0) {
        report += '\n<details>\n<summary>Request Headers</summary>\n\n```json\n';
        report += JSON.stringify(event.data.requestHeaders, null, 2);
        report += '\n```\n</details>\n';
      }

      if (event.data.responseHeaders && Object.keys(event.data.responseHeaders).length > 0) {
        report += '\n<details>\n<summary>Response Headers</summary>\n\n```json\n';
        report += JSON.stringify(event.data.responseHeaders, null, 2);
        report += '\n```\n</details>\n';
      }

      report += '\n';
    }
  });

  // Console Logs Summary
  if (consoleLogs.length > 0) {
    report += '---\n\n';
    report += `## Console Logs (Last ${Math.min(consoleLogs.length, 20)})\n\n`;
    consoleLogs.slice(-20).forEach((log) => {
      const time = new Date(log.timestamp).toLocaleTimeString('en-US', { hour12: false });
      report += `- [${time}] ${log.data.level.toUpperCase()}: ${log.data.message}\n`;
    });
    report += '\n';
  }

  // Screenshots note
  if (screenshots.length > 0) {
    report += '---\n\n';
    report += `## Screenshots (${screenshots.length})\n\n`;
    screenshots.forEach((ss, index) => {
      const time = new Date(ss.timestamp).toLocaleTimeString('en-US', { hour12: false });
      report += `📸 Screenshot ${index + 1} - ${time}\n`;
    });
    report += '\n**To use screenshots:** Click thumbnails in extension popup to copy, then paste into Claude Code\n\n';
  }

  report += '---\n\n';
  report += '*Generated by Vibe Logger*';

  return report;
}

// Show message
function showMessage(text, type = 'success') {
  message.textContent = text;
  message.className = `message show ${type}`;

  setTimeout(() => {
    message.classList.remove('show');
  }, 3000);
}
