// This script runs in the page context to capture console errors, exceptions, and network errors

(function() {
  'use strict';

  // Sensitive field names to redact
  const SENSITIVE_FIELDS = [
    'password', 'passwd', 'pwd',
    'token', 'accessToken', 'access_token', 'refreshToken', 'refresh_token',
    'apiKey', 'api_key', 'apiSecret', 'api_secret',
    'secret', 'secretKey', 'secret_key',
    'authorization', 'auth',
    'sessionId', 'session_id', 'sessionToken', 'session_token',
    'privateKey', 'private_key',
    'credential', 'credentials',
    'csrfToken', 'csrf_token'
  ];

  // Redact sensitive data from objects
  function redactSensitiveData(data) {
    if (!data || typeof data !== 'object') {
      return data;
    }

    if (Array.isArray(data)) {
      return data.map(item => redactSensitiveData(item));
    }

    const redacted = {};
    for (const [key, value] of Object.entries(data)) {
      const keyLower = key.toLowerCase();
      const isSensitive = SENSITIVE_FIELDS.some(field =>
        keyLower === field.toLowerCase() || keyLower.includes(field.toLowerCase())
      );

      if (isSensitive) {
        redacted[key] = '[REDACTED]';
      } else if (typeof value === 'object' && value !== null) {
        redacted[key] = redactSensitiveData(value);
      } else {
        redacted[key] = value;
      }
    }
    return redacted;
  }

  // Parse and redact request/response body
  function parseAndRedactBody(body, contentType) {
    if (!body) return null;

    try {
      // If it's already an object, redact it
      if (typeof body === 'object') {
        return redactSensitiveData(body);
      }

      // Try to parse as JSON
      if (contentType && contentType.includes('application/json')) {
        const parsed = JSON.parse(body);
        return redactSensitiveData(parsed);
      }

      // If it's a string that looks like JSON, try parsing
      if (typeof body === 'string' && (body.trim().startsWith('{') || body.trim().startsWith('['))) {
        try {
          const parsed = JSON.parse(body);
          return redactSensitiveData(parsed);
        } catch (e) {
          // Not JSON, return as-is
          return body;
        }
      }

      return body;
    } catch (e) {
      return body;
    }
  }

  // Helper to capture DOM snapshot for errors
  function captureDOMSnapshot() {
    try {
      // Get the active element or body
      const element = document.activeElement || document.body;
      if (!element) return null;

      // Capture element HTML (limited to 5000 chars)
      const html = element.outerHTML?.substring(0, 5000);

      // Capture computed styles for key properties
      const computedStyles = {};
      try {
        const styles = window.getComputedStyle(element);
        const importantProps = [
          'display', 'visibility', 'opacity', 'position', 'top', 'left', 'right', 'bottom',
          'width', 'height', 'margin', 'padding', 'border', 'background', 'color',
          'font-size', 'font-family', 'z-index', 'overflow', 'transform'
        ];
        importantProps.forEach(prop => {
          computedStyles[prop] = styles.getPropertyValue(prop);
        });
      } catch (e) {
        // Ignore style capture errors
      }

      // Capture element bounds
      let bounds = null;
      try {
        const rect = element.getBoundingClientRect();
        bounds = {
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
          top: rect.top,
          left: rect.left
        };
      } catch (e) {
        // Ignore bounds errors
      }

      // Capture visibility info
      const visibility = {
        isVisible: element.offsetParent !== null,
        offsetWidth: element.offsetWidth,
        offsetHeight: element.offsetHeight
      };

      // Capture parent chain (up to 3 levels)
      const parentChain = [];
      let parent = element.parentElement;
      for (let i = 0; i < 3 && parent; i++) {
        const parentInfo = {
          tagName: parent.tagName,
          id: parent.id || undefined,
          className: parent.className || undefined
        };
        parentChain.push(parentInfo);
        parent = parent.parentElement;
      }

      return {
        html,
        computedStyles,
        bounds,
        visibility,
        parentChain,
        tagName: element.tagName,
        id: element.id || undefined,
        className: element.className || undefined
      };
    } catch (e) {
      return null;
    }
  }

  // Helper to stringify objects with limited depth
  function stringifyWithDepth(obj, maxDepth = 3, currentDepth = 0) {
    if (currentDepth >= maxDepth) {
      return '[Max Depth Reached]';
    }

    if (obj === null) return 'null';
    if (obj === undefined) return 'undefined';

    const objType = typeof obj;
    if (objType === 'string' || objType === 'number' || objType === 'boolean') {
      return String(obj);
    }

    if (objType === 'function') {
      return '[Function]';
    }

    if (obj instanceof Error) {
      return `${obj.name}: ${obj.message}`;
    }

    if (Array.isArray(obj)) {
      if (obj.length === 0) return '[]';
      if (currentDepth === maxDepth - 1) return `[Array(${obj.length})]`;
      const items = obj.slice(0, 5).map(item => stringifyWithDepth(item, maxDepth, currentDepth + 1));
      return `[${items.join(', ')}${obj.length > 5 ? ', ...' : ''}]`;
    }

    try {
      const keys = Object.keys(obj);
      if (keys.length === 0) return '{}';
      if (currentDepth === maxDepth - 1) return `{${keys.length} keys}`;

      const pairs = keys.slice(0, 5).map(key => {
        const value = stringifyWithDepth(obj[key], maxDepth, currentDepth + 1);
        return `${key}: ${value}`;
      });
      return `{${pairs.join(', ')}${keys.length > 5 ? ', ...' : ''}}`;
    } catch (e) {
      return '[Object]';
    }
  }

  // Store original console methods
  const originalConsoleError = console.error;
  const originalConsoleLog = console.log;
  const originalConsoleInfo = console.info;
  const originalConsoleWarn = console.warn;

  // Override console.error to capture messages
  console.error = function(...args) {
    // Call original console.error
    originalConsoleError.apply(console, args);

    // Send error to content script
    const errorMessage = args.map(arg => {
      if (typeof arg === 'object') {
        try {
          return JSON.stringify(arg);
        } catch (e) {
          return String(arg);
        }
      }
      return String(arg);
    }).join(' ');

    // Capture DOM snapshot
    const domSnapshot = captureDOMSnapshot();

    window.dispatchEvent(new CustomEvent('consoleErrorCaptured', {
      detail: {
        message: errorMessage,
        timestamp: new Date().toISOString(),
        url: window.location.href,
        source: 'console.error',
        domSnapshot
      }
    }));
  };

  // Override console.log to capture messages
  console.log = function(...args) {
    // Call original console.log
    originalConsoleLog.apply(console, args);

    // Send log to content script with limited depth
    const logMessage = args.map(arg => stringifyWithDepth(arg)).join(' ');

    window.dispatchEvent(new CustomEvent('consoleLogCaptured', {
      detail: {
        level: 'log',
        message: logMessage,
        timestamp: new Date().toISOString(),
        url: window.location.href
      }
    }));
  };

  // Override console.info to capture messages
  console.info = function(...args) {
    // Call original console.info
    originalConsoleInfo.apply(console, args);

    // Send info to content script with limited depth
    const infoMessage = args.map(arg => stringifyWithDepth(arg)).join(' ');

    window.dispatchEvent(new CustomEvent('consoleLogCaptured', {
      detail: {
        level: 'info',
        message: infoMessage,
        timestamp: new Date().toISOString(),
        url: window.location.href
      }
    }));
  };

  // Override console.warn to capture messages
  console.warn = function(...args) {
    // Call original console.warn
    originalConsoleWarn.apply(console, args);

    // Send warning to content script with limited depth
    const warnMessage = args.map(arg => stringifyWithDepth(arg)).join(' ');

    window.dispatchEvent(new CustomEvent('consoleLogCaptured', {
      detail: {
        level: 'warn',
        message: warnMessage,
        timestamp: new Date().toISOString(),
        url: window.location.href
      }
    }));
  };

  // Capture uncaught exceptions
  window.addEventListener('error', (event) => {
    // Capture DOM snapshot
    const domSnapshot = captureDOMSnapshot();

    const errorData = {
      message: event.message || 'Unknown error',
      source: event.filename ? `${event.filename}:${event.lineno}:${event.colno}` : 'Unknown source',
      timestamp: new Date().toISOString(),
      url: window.location.href,
      stack: event.error?.stack || '',
      domSnapshot
    };

    window.dispatchEvent(new CustomEvent('consoleErrorCaptured', {
      detail: errorData
    }));
  }, true);

  // Capture unhandled promise rejections
  window.addEventListener('unhandledrejection', (event) => {
    // Capture DOM snapshot
    const domSnapshot = captureDOMSnapshot();

    const errorData = {
      message: event.reason?.message || String(event.reason) || 'Unhandled Promise Rejection',
      source: event.reason?.stack || 'Promise',
      timestamp: new Date().toISOString(),
      url: window.location.href,
      stack: event.reason?.stack || '',
      domSnapshot
    };

    window.dispatchEvent(new CustomEvent('consoleErrorCaptured', {
      detail: errorData
    }));
  });

  // ============================================================================
  // Network Error Interception (Fetch API)
  // ============================================================================

  const originalFetch = window.fetch;

  window.fetch = async function(...args) {
    const startTime = Date.now();
    const timestamp = new Date().toISOString();

    // Parse request details
    let url, init;
    if (typeof args[0] === 'string') {
      url = args[0];
      init = args[1] || {};
    } else if (args[0] instanceof Request) {
      url = args[0].url;
      init = args[0];
    } else {
      url = String(args[0]);
      init = args[1] || {};
    }

    const method = init.method || 'GET';

    // Capture request headers
    const requestHeaders = {};
    if (init.headers) {
      if (init.headers instanceof Headers) {
        init.headers.forEach((value, key) => {
          requestHeaders[key] = value;
        });
      } else if (typeof init.headers === 'object') {
        Object.assign(requestHeaders, init.headers);
      }
    }

    // Capture request body
    let requestBody = null;
    if (init.body) {
      try {
        if (typeof init.body === 'string') {
          requestBody = init.body;
        } else if (init.body instanceof FormData) {
          requestBody = '[FormData]';
        } else if (init.body instanceof URLSearchParams) {
          requestBody = init.body.toString();
        } else {
          requestBody = String(init.body);
        }
      } catch (e) {
        requestBody = '[Unable to capture body]';
      }
    }

    try {
      // Call original fetch
      const response = await originalFetch.apply(this, args);

      // Check if it's an error response
      if (response.status >= 400) {
        // Clone response to read body without consuming it
        const clonedResponse = response.clone();

        // Capture response headers
        const responseHeaders = {};
        clonedResponse.headers.forEach((value, key) => {
          responseHeaders[key] = value;
        });

        // Capture response body
        let responseBody = null;
        try {
          const contentType = clonedResponse.headers.get('content-type') || '';
          const text = await clonedResponse.text();
          responseBody = text;
        } catch (e) {
          responseBody = '[Unable to capture response body]';
        }

        // Parse and redact bodies
        const contentType = responseHeaders['content-type'] || '';
        const parsedRequestBody = parseAndRedactBody(requestBody, requestHeaders['content-type']);
        const parsedResponseBody = parseAndRedactBody(responseBody, contentType);

        // Redact sensitive headers
        const redactedRequestHeaders = redactSensitiveData(requestHeaders);
        const redactedResponseHeaders = redactSensitiveData(responseHeaders);

        // Dispatch network error event
        window.dispatchEvent(new CustomEvent('networkErrorCaptured', {
          detail: {
            timestamp,
            url,
            method,
            statusCode: response.status,
            statusText: response.statusText,
            requestHeaders: redactedRequestHeaders,
            requestBody: parsedRequestBody,
            responseHeaders: redactedResponseHeaders,
            responseBody: parsedResponseBody,
            duration: Date.now() - startTime,
            source: 'fetch'
          }
        }));
      }

      return response;
    } catch (error) {
      // Network error (connection failed, timeout, etc.)
      const parsedRequestBody = parseAndRedactBody(requestBody, requestHeaders['content-type']);
      const redactedRequestHeaders = redactSensitiveData(requestHeaders);

      window.dispatchEvent(new CustomEvent('networkErrorCaptured', {
        detail: {
          timestamp,
          url,
          method,
          statusCode: 0,
          statusText: error.message || 'Network Error',
          requestHeaders: redactedRequestHeaders,
          requestBody: parsedRequestBody,
          responseHeaders: {},
          responseBody: null,
          duration: Date.now() - startTime,
          source: 'fetch',
          errorMessage: error.message
        }
      }));

      throw error;
    }
  };

  // ============================================================================
  // Network Error Interception (XMLHttpRequest)
  // ============================================================================

  const originalXHROpen = XMLHttpRequest.prototype.open;
  const originalXHRSend = XMLHttpRequest.prototype.send;
  const originalXHRSetRequestHeader = XMLHttpRequest.prototype.setRequestHeader;

  XMLHttpRequest.prototype.open = function(method, url, ...args) {
    this._errorLoggerData = {
      method,
      url,
      timestamp: new Date().toISOString(),
      startTime: Date.now(),
      requestHeaders: {}
    };
    return originalXHROpen.call(this, method, url, ...args);
  };

  XMLHttpRequest.prototype.setRequestHeader = function(header, value) {
    if (this._errorLoggerData) {
      this._errorLoggerData.requestHeaders[header] = value;
    }
    return originalXHRSetRequestHeader.call(this, header, value);
  };

  XMLHttpRequest.prototype.send = function(body) {
    const xhr = this;

    if (xhr._errorLoggerData) {
      xhr._errorLoggerData.requestBody = body || null;

      // Listen for load event
      xhr.addEventListener('load', function() {
        if (xhr.status >= 400 && xhr._errorLoggerData) {
          // Capture response headers
          const responseHeaders = {};
          const headerString = xhr.getAllResponseHeaders();
          if (headerString) {
            headerString.split('\r\n').forEach(line => {
              const parts = line.split(': ');
              if (parts.length === 2) {
                responseHeaders[parts[0]] = parts[1];
              }
            });
          }

          // Parse and redact bodies
          const contentType = responseHeaders['content-type'] || '';
          const requestContentType = xhr._errorLoggerData.requestHeaders['Content-Type'] || '';
          const parsedRequestBody = parseAndRedactBody(xhr._errorLoggerData.requestBody, requestContentType);
          const parsedResponseBody = parseAndRedactBody(xhr.responseText, contentType);

          // Redact sensitive headers
          const redactedRequestHeaders = redactSensitiveData(xhr._errorLoggerData.requestHeaders);
          const redactedResponseHeaders = redactSensitiveData(responseHeaders);

          window.dispatchEvent(new CustomEvent('networkErrorCaptured', {
            detail: {
              timestamp: xhr._errorLoggerData.timestamp,
              url: xhr._errorLoggerData.url,
              method: xhr._errorLoggerData.method,
              statusCode: xhr.status,
              statusText: xhr.statusText,
              requestHeaders: redactedRequestHeaders,
              requestBody: parsedRequestBody,
              responseHeaders: redactedResponseHeaders,
              responseBody: parsedResponseBody,
              duration: Date.now() - xhr._errorLoggerData.startTime,
              source: 'xhr'
            }
          }));
        }
      });

      // Listen for error event
      xhr.addEventListener('error', function() {
        if (xhr._errorLoggerData) {
          const requestContentType = xhr._errorLoggerData.requestHeaders['Content-Type'] || '';
          const parsedRequestBody = parseAndRedactBody(xhr._errorLoggerData.requestBody, requestContentType);
          const redactedRequestHeaders = redactSensitiveData(xhr._errorLoggerData.requestHeaders);

          window.dispatchEvent(new CustomEvent('networkErrorCaptured', {
            detail: {
              timestamp: xhr._errorLoggerData.timestamp,
              url: xhr._errorLoggerData.url,
              method: xhr._errorLoggerData.method,
              statusCode: 0,
              statusText: 'Network Error',
              requestHeaders: redactedRequestHeaders,
              requestBody: parsedRequestBody,
              responseHeaders: {},
              responseBody: null,
              duration: Date.now() - xhr._errorLoggerData.startTime,
              source: 'xhr',
              errorMessage: 'Connection failed'
            }
          }));
        }
      });

      // Listen for timeout event
      xhr.addEventListener('timeout', function() {
        if (xhr._errorLoggerData) {
          const requestContentType = xhr._errorLoggerData.requestHeaders['Content-Type'] || '';
          const parsedRequestBody = parseAndRedactBody(xhr._errorLoggerData.requestBody, requestContentType);
          const redactedRequestHeaders = redactSensitiveData(xhr._errorLoggerData.requestHeaders);

          window.dispatchEvent(new CustomEvent('networkErrorCaptured', {
            detail: {
              timestamp: xhr._errorLoggerData.timestamp,
              url: xhr._errorLoggerData.url,
              method: xhr._errorLoggerData.method,
              statusCode: 0,
              statusText: 'Request Timeout',
              requestHeaders: redactedRequestHeaders,
              requestBody: parsedRequestBody,
              responseHeaders: {},
              responseBody: null,
              duration: Date.now() - xhr._errorLoggerData.startTime,
              source: 'xhr',
              errorMessage: 'Request timeout'
            }
          }));
        }
      });
    }

    return originalXHRSend.call(this, body);
  };

})();
