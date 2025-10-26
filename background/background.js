// Background service worker for network request monitoring

// Listen for network request completion
chrome.webRequest.onCompleted.addListener(
  async (details) => {
    // Check if session is active
    const result = await chrome.storage.local.get([
      'sessionActive',
      'trackCurrentTabOnly',
      'sessionTabId'
    ]);
    if (!result.sessionActive) return;

    // Check tab restriction
    if (result.trackCurrentTabOnly && details.tabId !== result.sessionTabId) {
      return; // Skip events from other tabs
    }

    // Capture HTTP error responses (400-599)
    if (details.statusCode >= 400 && details.statusCode < 600) {
      const networkError = {
        type: 'networkError',
        timestamp: new Date().toISOString(),
        data: {
          url: details.url,
          method: details.method,
          statusCode: details.statusCode,
          statusText: getStatusText(details.statusCode),
          statusLine: `${details.statusCode} - ${getStatusText(details.statusCode)}`,
          source: 'webRequest',
          tabId: details.tabId,
          // Include empty objects for consistency with fetch/XHR errors
          requestHeaders: {},
          responseHeaders: {}
        }
      };

      await addEvent(networkError);
    }
  },
  { urls: ["<all_urls>"] }
);

// Listen for network request errors (connection failures, timeouts)
chrome.webRequest.onErrorOccurred.addListener(
  async (details) => {
    // Check if session is active
    const result = await chrome.storage.local.get([
      'sessionActive',
      'trackCurrentTabOnly',
      'sessionTabId'
    ]);
    if (!result.sessionActive) return;

    // Check tab restriction
    if (result.trackCurrentTabOnly && details.tabId !== result.sessionTabId) {
      return; // Skip events from other tabs
    }

    const networkError = {
      type: 'networkError',
      timestamp: new Date().toISOString(),
      data: {
        url: details.url,
        method: details.method,
        statusCode: 0,
        statusText: details.error || 'Connection Failed',
        statusLine: details.error || 'Connection Failed',
        source: 'webRequest',
        errorMessage: details.error,
        tabId: details.tabId,
        // Include empty objects for consistency with fetch/XHR errors
        requestHeaders: {},
        responseHeaders: {}
      }
    };

    await addEvent(networkError);
  },
  { urls: ["<all_urls>"] }
);

// Helper function to add event to storage with deduplication
async function addEvent(event) {
  const result = await chrome.storage.local.get(['events']);
  const events = result.events || [];

  // Check for duplicates - if there's already a network error with the same URL and method
  // within the last 2 seconds, skip this one (it was likely captured by fetch/XHR interception)
  const eventTime = new Date(event.timestamp).getTime();
  const isDuplicate = events.some(existingEvent => {
    if (existingEvent.type !== 'networkError') return false;
    if (existingEvent.data.url !== event.data.url) return false;
    if (existingEvent.data.method !== event.data.method) return false;

    const existingTime = new Date(existingEvent.timestamp).getTime();
    const timeDiff = Math.abs(eventTime - existingTime);

    // If the existing event has detailed data (requestBody/responseBody), it's from fetch/XHR
    // and we should skip this webRequest event
    if (timeDiff < 2000 && (existingEvent.data.requestBody !== undefined || existingEvent.data.responseBody !== undefined)) {
      return true;
    }

    return false;
  });

  if (!isDuplicate) {
    events.push(event);
    await chrome.storage.local.set({ events });
  }
}

// Helper function to get HTTP status text
function getStatusText(statusCode) {
  const statusTexts = {
    400: 'Bad Request',
    401: 'Unauthorized',
    402: 'Payment Required',
    403: 'Forbidden',
    404: 'Not Found',
    405: 'Method Not Allowed',
    406: 'Not Acceptable',
    407: 'Proxy Authentication Required',
    408: 'Request Timeout',
    409: 'Conflict',
    410: 'Gone',
    411: 'Length Required',
    412: 'Precondition Failed',
    413: 'Payload Too Large',
    414: 'URI Too Long',
    415: 'Unsupported Media Type',
    416: 'Range Not Satisfiable',
    417: 'Expectation Failed',
    418: 'I\'m a teapot',
    422: 'Unprocessable Entity',
    429: 'Too Many Requests',
    500: 'Internal Server Error',
    501: 'Not Implemented',
    502: 'Bad Gateway',
    503: 'Service Unavailable',
    504: 'Gateway Timeout',
    505: 'HTTP Version Not Supported'
  };
  return statusTexts[statusCode] || 'Unknown Error';
}

// Listen for messages from content script or popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'getSessionData') {
    chrome.storage.local.get(['sessionActive', 'sessionStart', 'events'], (result) => {
      sendResponse(result);
    });
    return true; // Keep channel open for async response
  }

  if (message.type === 'getCurrentTabId') {
    // Return the tab ID of the sender
    sendResponse({ tabId: sender.tab?.id });
    return true;
  }
});
