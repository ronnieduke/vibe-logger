// Content script for tracking user actions and relaying errors

let sessionActive = false;
let lastUrl = location.href;
let currentTabId = null;

// Initialize
(async function init() {
  // Inject the page-context script for console error capture
  injectPageScript();

  // Get current tab ID
  try {
    const response = await chrome.runtime.sendMessage({ type: 'getCurrentTabId' });
    currentTabId = response?.tabId;
  } catch (e) {
    console.error('Failed to get current tab ID:', e);
  }

  // Check if session is active
  const result = await chrome.storage.local.get(['sessionActive']);
  sessionActive = result.sessionActive || false;

  if (sessionActive) {
    startTracking();
  }

  // Listen for session state changes
  chrome.storage.onChanged.addListener((changes) => {
    if (changes.sessionActive) {
      sessionActive = changes.sessionActive.newValue;
      if (sessionActive) {
        startTracking();
        recordPageLoad();
      }
    }
  });

  // Record initial page load if session is active
  if (sessionActive) {
    recordPageLoad();
  }
})();

// Inject the page-context script
function injectPageScript() {
  const script = document.createElement('script');
  script.src = chrome.runtime.getURL('scripts/injected.js');
  script.onload = function() {
    this.remove();
  };
  (document.head || document.documentElement).appendChild(script);
}

// Check if tracking should happen in current tab
async function shouldTrackInCurrentTab() {
  if (!sessionActive) return false;

  // Get session settings
  const result = await chrome.storage.local.get(['trackCurrentTabOnly', 'sessionTabId']);

  // If not restricting to current tab, always track
  if (!result.trackCurrentTabOnly) {
    return true;
  }

  // If restricting to current tab, check if we're in the right tab
  return currentTabId === result.sessionTabId;
}

// Start tracking user actions and errors
function startTracking() {
  // Listen for console errors from injected script
  window.addEventListener('consoleErrorCaptured', handleConsoleError);

  // Listen for console logs from injected script
  window.addEventListener('consoleLogCaptured', handleConsoleLog);

  // Listen for network errors from injected script
  window.addEventListener('networkErrorCaptured', handleNetworkError);

  // Track clicks
  document.addEventListener('click', handleClick, true);

  // Track input changes
  document.addEventListener('input', handleInput, true);

  // Track form submissions
  document.addEventListener('submit', handleFormSubmit, true);

  // Track select/dropdown changes
  document.addEventListener('change', handleChange, true);

  // Track SPA navigation (History API)
  monitorHistoryChanges();

  // Monitor DOM changes for modals and loading states
  startDOMObserver();

  // Monitor URL changes (for SPAs)
  setInterval(checkUrlChange, 500);
}

// Handle console errors from injected script
async function handleConsoleError(event) {
  if (!(await shouldTrackInCurrentTab())) return;

  const consoleError = {
    type: 'consoleError',
    timestamp: event.detail.timestamp,
    data: {
      message: event.detail.message,
      source: event.detail.source,
      url: event.detail.url,
      stack: event.detail.stack,
      domSnapshot: event.detail.domSnapshot
    }
  };

  addEvent(consoleError);
}

// Handle console logs from injected script
async function handleConsoleLog(event) {
  if (!(await shouldTrackInCurrentTab())) return;

  const consoleLog = {
    type: 'consoleLog',
    timestamp: event.detail.timestamp,
    data: {
      level: event.detail.level,
      message: event.detail.message,
      url: event.detail.url
    }
  };

  addEvent(consoleLog);
}

// Handle network errors from injected script
async function handleNetworkError(event) {
  if (!(await shouldTrackInCurrentTab())) return;

  const networkError = {
    type: 'networkError',
    timestamp: event.detail.timestamp,
    data: {
      url: event.detail.url,
      method: event.detail.method,
      statusCode: event.detail.statusCode,
      statusText: event.detail.statusText,
      requestHeaders: event.detail.requestHeaders,
      requestBody: event.detail.requestBody,
      responseHeaders: event.detail.responseHeaders,
      responseBody: event.detail.responseBody,
      duration: event.detail.duration,
      source: event.detail.source,
      errorMessage: event.detail.errorMessage
    }
  };

  addEvent(networkError);
}

// Handle click events
async function handleClick(event) {
  if (!(await shouldTrackInCurrentTab())) return;

  const target = event.target;
  const elementDesc = getElementDescription(target);

  // Determine if it's a button or link
  let actionType = 'CLICKED ELEMENT';
  if (target.tagName === 'BUTTON' || target.type === 'button' || target.type === 'submit') {
    actionType = 'CLICKED BUTTON';
  } else if (target.tagName === 'A' || target.closest('a')) {
    actionType = 'CLICKED LINK';
    const link = target.tagName === 'A' ? target : target.closest('a');
    if (link.href) {
      elementDesc.destination = link.href;
    }
  }

  const action = {
    type: 'action',
    timestamp: new Date().toISOString(),
    data: {
      actionType,
      element: elementDesc,
      url: window.location.href
    }
  };

  addEvent(action);
}

// Handle input events
async function handleInput(event) {
  const target = event.target;
  if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA') return;

  const action = {
    type: 'action',
    timestamp: new Date().toISOString(),
    data: {
      actionType: 'INPUT CHANGE',
      element: getElementDescription(target),
      url: window.location.href
    }
  };

  // Debounce to avoid too many events
  clearTimeout(target._inputTimeout);
  target._inputTimeout = setTimeout(async () => {
    if (await shouldTrackInCurrentTab()) {
      addEvent(action);
    }
  }, 1000);
}

// Handle form submissions
async function handleFormSubmit(event) {
  if (!(await shouldTrackInCurrentTab())) return;

  const form = event.target;
  const action = {
    type: 'action',
    timestamp: new Date().toISOString(),
    data: {
      actionType: 'FORM SUBMISSION',
      element: getElementDescription(form),
      url: window.location.href
    }
  };

  addEvent(action);
}

// Handle select/dropdown changes
async function handleChange(event) {
  if (!(await shouldTrackInCurrentTab())) return;

  const target = event.target;
  if (target.tagName !== 'SELECT') return;

  const selectedOption = target.options[target.selectedIndex];
  const elementDesc = getElementDescription(target);
  elementDesc.selectedValue = selectedOption ? selectedOption.text : '';

  const action = {
    type: 'action',
    timestamp: new Date().toISOString(),
    data: {
      actionType: 'DROPDOWN CHANGE',
      element: elementDesc,
      url: window.location.href
    }
  };

  addEvent(action);
}

// Record page load
async function recordPageLoad() {
  if (!(await shouldTrackInCurrentTab())) return;

  const action = {
    type: 'action',
    timestamp: new Date().toISOString(),
    data: {
      actionType: 'PAGE LOAD',
      element: { description: 'Initial page load' },
      url: window.location.href
    }
  };

  addEvent(action);
}

// Record page navigation
async function recordPageNavigation(from, to) {
  if (!(await shouldTrackInCurrentTab())) return;

  const action = {
    type: 'action',
    timestamp: new Date().toISOString(),
    data: {
      actionType: 'PAGE NAVIGATION',
      element: {
        description: `From: ${from} → To: ${to}`
      },
      url: to,
      fromUrl: from
    }
  };

  addEvent(action);
}

// Monitor History API for SPA navigation
function monitorHistoryChanges() {
  const originalPushState = history.pushState;
  const originalReplaceState = history.replaceState;

  history.pushState = function(...args) {
    const prevUrl = location.href;
    originalPushState.apply(this, args);
    const newUrl = location.href;
    if (prevUrl !== newUrl) {
      recordPageNavigation(prevUrl, newUrl);
      lastUrl = newUrl;
    }
  };

  history.replaceState = function(...args) {
    const prevUrl = location.href;
    originalReplaceState.apply(this, args);
    const newUrl = location.href;
    if (prevUrl !== newUrl) {
      recordPageNavigation(prevUrl, newUrl);
      lastUrl = newUrl;
    }
  };

  window.addEventListener('popstate', () => {
    const newUrl = location.href;
    if (lastUrl !== newUrl) {
      recordPageNavigation(lastUrl, newUrl);
      lastUrl = newUrl;
    }
  });
}

// Check for URL changes (backup for SPAs)
function checkUrlChange() {
  if (!sessionActive) return;
  const currentUrl = location.href;
  if (currentUrl !== lastUrl) {
    recordPageNavigation(lastUrl, currentUrl);
    lastUrl = currentUrl;
  }
}

// DOM Mutation Observer for modals and loading states
function startDOMObserver() {
  const observer = new MutationObserver((mutations) => {
    if (!sessionActive) return;

    for (const mutation of mutations) {
      // Check for added nodes that might be modals or loading indicators
      for (const node of mutation.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) {
          // Check if it's a modal
          if (isModal(node)) {
            recordDOMChange('Modal opened', node);
          }
          // Check if it's a loading indicator
          else if (isLoadingIndicator(node)) {
            recordDOMChange('Loading indicator shown', node);
          }
        }
      }

      // Check for removed nodes
      for (const node of mutation.removedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) {
          if (isModal(node)) {
            recordDOMChange('Modal closed', node);
          }
          else if (isLoadingIndicator(node)) {
            recordDOMChange('Loading indicator hidden', node);
          }
        }
      }
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
}

// Check if element is a modal
function isModal(element) {
  const role = element.getAttribute('role');
  const ariaModal = element.getAttribute('aria-modal');
  const classes = element.className || '';

  return role === 'dialog' ||
         ariaModal === 'true' ||
         classes.includes('modal') ||
         classes.includes('dialog') ||
         classes.includes('popup') ||
         classes.includes('overlay');
}

// Check if element is a loading indicator
function isLoadingIndicator(element) {
  const classes = element.className || '';
  const ariaLive = element.getAttribute('aria-live');
  const role = element.getAttribute('role');

  return classes.includes('loading') ||
         classes.includes('spinner') ||
         classes.includes('loader') ||
         ariaLive === 'polite' ||
         ariaLive === 'assertive' ||
         role === 'status' ||
         role === 'alert';
}

// Record DOM change
async function recordDOMChange(description, element) {
  if (!(await shouldTrackInCurrentTab())) return;

  const action = {
    type: 'action',
    timestamp: new Date().toISOString(),
    data: {
      actionType: 'DOM CHANGE',
      element: {
        description,
        ...getElementDescription(element)
      },
      url: window.location.href
    }
  };

  addEvent(action);
}

// Get element description
function getElementDescription(element) {
  const desc = {};

  // Tag name
  desc.tag = element.tagName?.toLowerCase();

  // ID
  if (element.id) {
    desc.id = element.id;
  }

  // Class
  if (element.className && typeof element.className === 'string') {
    desc.class = element.className.split(' ').filter(c => c).join('.');
  }

  // Text content
  const text = element.textContent?.trim().substring(0, 100);
  if (text && text.length > 0) {
    desc.text = text;
  }

  // For inputs, get type and name
  if (element.tagName === 'INPUT') {
    desc.inputType = element.type;
    if (element.name) desc.name = element.name;
    if (element.placeholder) desc.placeholder = element.placeholder;
  }

  // For forms, get action
  if (element.tagName === 'FORM' && element.action) {
    desc.action = element.action;
  }

  // Build description string
  let descString = desc.tag || 'element';
  if (desc.text) {
    descString = `"${desc.text}"`;
  } else if (desc.id) {
    descString += `#${desc.id}`;
  } else if (desc.class) {
    descString += `.${desc.class}`;
  }

  if (desc.inputType) {
    descString += ` (type: ${desc.inputType})`;
  }

  desc.description = descString;

  return desc;
}

// Add event to storage
async function addEvent(event) {
  const result = await chrome.storage.local.get(['events']);
  const events = result.events || [];
  events.push(event);
  await chrome.storage.local.set({ events });
}
