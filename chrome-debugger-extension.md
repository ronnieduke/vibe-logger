**Project: Chrome Extension for Error Logging with User Action Recording**

I need you to create a Chrome extension that captures console and network errors during a testing session AND records all user actions (page navigation, clicks, inputs, etc.) so I can document the exact steps to reproduce bugs and paste them into AI coding tools for debugging.

**Core Requirements:**

1.  **Session Management**
    
    -   Start/stop error collection sessions via extension popup
        
    -   Clear all collected errors and action history to start fresh session
        
    -   Display real-time count of errors and recorded actions in the popup
        
    -   Session should track: start time, total errors, total actions recorded
        
2.  **Console Error Capture**
    
    -   Capture all JavaScript console.error() messages
        
    -   Capture uncaught exceptions and promise rejections
        
    -   Record: error message, source file, line number, timestamp, page URL
        
3.  **Network Error Capture**
    
    -   Capture failed HTTP requests (connection failures, timeouts)
        
    -   Capture HTTP error responses (status codes 400-599)
        
    -   Record: URL, HTTP method, status code, error text, timestamp
        
4.  **User Action Recording**
    
    -   Track page loads and URL changes (including initial page load)
        
    -   Track button clicks (record button text or ID)
        
    -   Track link clicks (record link text and destination)
        
    -   Track form input changes (record field name/ID and that input occurred - NOT the actual values for privacy)
        
    -   Track form submissions
        
    -   Track select/dropdown changes (record field name and selected option text)
        
    -   Track any significant DOM state changes or route changes (for SPAs)
        
    -   Each action should include: timestamp, action type, element description, page URL
        
5.  **Report Generation**
    
    -   Format captured data into a clean, readable step-by-step report
        
    -   Include session metadata (start time, duration, total error counts, total actions)
        
    -   Show chronological timeline that interleaves user actions and errors
        
    -   Group similar information for clarity:
        
        -   Session overview at top
            
        -   Step-by-step actions and errors in chronological order
            
        -   Summary of all errors at the end for quick reference
            
    -   One-click "Copy Report" button to copy formatted report to clipboard
        
6.  **User Interface**
    
    -   Simple popup with buttons: "Start Session", "Copy Report", "Clear Session"
        
    -   Display current counts: Actions Recorded, Console Errors, Network Errors
        
    -   Counts should update in real-time during the session
        
    -   Show confirmation messages when actions complete
        
    -   Keep it minimal and functional
        
7.  **Technical Constraints**
    
    -   Use Manifest V3 (latest Chrome extension format)
        
    -   Must work on localhost URLs for testing local development apps
        
    -   Must work with single-page applications (SPAs) that use client-side routing
        
    -   Should not interfere with normal page functionality
        
    -   Data should persist during the session even when navigating between pages
        
    -   For privacy: do NOT capture actual text typed into inputs, only that input occurred
        

**Output Format Example:**

The copied report should look something like this:

text

`=== SESSION REPORT FOR DEBUGGING ===   Session Start: 2025-10-24T21:15:30Z Session Duration: 3 minutes 45 seconds Actions Recorded: 8 Console Errors: 2 Network Errors: 1   ## STEP-BY-STEP REPRODUCTION:   1. [21:15:30] PAGE LOAD
 URL: http://localhost:3000/   2. [21:15:35] CLICKED BUTTON
 Element: "Login" button Page: http://localhost:3000/   3. [21:15:40] PAGE NAVIGATION
 From: http://localhost:3000/ To: http://localhost:3000/dashboard   4. [21:15:42] NETWORK ERROR ⚠️
 URL: http://localhost:3000/api/user Status: 404 - Not Found   5. [21:15:48] CLICKED LINK
 Element: "View Profile" link Page: http://localhost:3000/dashboard   6. [21:15:50] PAGE NAVIGATION
 From: http://localhost:3000/dashboard To: http://localhost:3000/profile   7. [21:16:02] INPUT CHANGE
 Element: Search box (id: "user-search") Page: http://localhost:3000/profile   8. [21:16:05] CLICKED BUTTON
 Element: "Search" button (class: "search-btn") Page: http://localhost:3000/profile   9. [21:16:06] CONSOLE ERROR ⚠️
 Message: Uncaught TypeError: Cannot read property 'map' of undefined Source: profile.js:142 Page: http://localhost:3000/profile   10. [21:16:08] CONSOLE ERROR ⚠️
 Message: Failed to fetch user data Source: api-client.js:67 Page: http://localhost:3000/profile   ## ERROR SUMMARY:   CONSOLE ERRORS (2): 1. Uncaught TypeError: Cannot read property 'map' of undefined
 - Source: profile.js:142 - Page: http://localhost:3000/profile - Time: 21:16:06   2. Failed to fetch user data
 - Source: api-client.js:67 - Page: http://localhost:3000/profile - Time: 21:16:08   NETWORK ERRORS (1): 1. GET http://localhost:3000/api/user
 - Status: 404 - Not Found - Time: 21:15:42   === END REPORT ===` 

**What I Don't Need:**

-   Fancy styling or complex UI
    
-   Capturing actual passwords or sensitive input values
    
-   Screenshot or video capture
    
-   Error analytics or grouping logic
    
-   Cloud storage or persistence between browser sessions
    
-   Performance monitoring beyond errors
    

**Privacy Note:**  
When tracking form inputs, only record that an input event occurred on a specific field. Do NOT capture the actual values typed by the user for privacy and security reasons.

**Deliverables:**

-   All necessary files for a working Chrome extension
    
-   Brief README with installation and usage instructions
    
-   The extension should be ready to load as "unpacked extension" in Chrome developer mode
    

Please create a complete, working Chrome extension that meets these requirements. The goal is to make it easy to reproduce bugs by seeing exactly what user actions led to each error.
