// Main content script that runs on all pages
console.log('Smart Focus Companion content script loaded');

// Check if extension context is still valid
let extensionValid = true;
try {
  chrome.runtime.getURL('/');
} catch (e) {
  console.warn('Extension context already invalidated');
  extensionValid = false;
}

if (!extensionValid) {
  // Don't initialize if extension context is invalid
  console.log('Skipping initialization due to invalid extension context');
} else {
  // Listen for messages from background script
  chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
    try {
      switch (request.type) {
        case 'CHECK_FOCUS_MODE':
          // Handle focus mode checks
          sendResponse({ success: true });
          break;
        
        case 'SHOW_INTENTIONALITY_PROMPT':
          // Redirect to intentionality prompt page
          const { domain, url } = request.data;
          const promptUrl = chrome.runtime.getURL(`intentionality-prompt.html?domain=${encodeURIComponent(domain)}&url=${encodeURIComponent(url)}`);
          window.location.href = promptUrl;
          break;
        
        default:
          break;
      }
    } catch (error) {
      console.error('Error handling message:', error);
    }
    
    return true; // Keep message channel open for async response
  });

  // Helper function to normalize domain (remove www.)
  function normalizeDomain(hostname: string): string {
    return hostname.replace(/^www\./, '');
  }

  // Track time spent on current domain
  let startTime = Date.now();
  let lastSentTime = Date.now();
  let currentDomain = normalizeDomain(window.location.hostname);
  let isPageVisible = !document.hidden;
  let isFullscreen = false;
  let lastUrl = window.location.href;

  // Function to send time tracking data
  function sendTimeData(forceSend = false) {
    const now = Date.now();
    const timeSinceStart = now - startTime;
    const timeSinceLastSent = now - lastSentTime;
    
    // Send if: forced, or more than 30 seconds since last send, or leaving page
    if (forceSend || timeSinceLastSent > 30000) {
      if (timeSinceStart > 1000) { // Only track if spent more than 1 second
        chrome.runtime.sendMessage({
          type: 'TRACK_TIME',
          data: {
            domain: currentDomain,
            url: window.location.href,
            timeSpent: timeSinceStart,
            timestamp: new Date().toISOString()
          }
        }).catch(() => {
          // Ignore errors (e.g., if extension context is invalidated)
        });
        
        // Reset tracking after sending
        startTime = now;
        lastSentTime = now;
      }
    }
  }

  // Handle page visibility changes
  document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    // Page became hidden - send accumulated time
    if (isPageVisible) {
      sendTimeData(true);
      isPageVisible = false;
    }
  } else {
    // Page became visible - restart tracking
    if (!isPageVisible) {
      startTime = Date.now();
      lastSentTime = Date.now();
      isPageVisible = true;
    }
  }
});

  // Handle fullscreen changes
  document.addEventListener('fullscreenchange', () => {
    const wasFullscreen = isFullscreen;
    isFullscreen = !!document.fullscreenElement;
    
    // Send time data when entering or exiting fullscreen
    if (wasFullscreen !== isFullscreen) {
      sendTimeData(true);
      // Reset timer for the new state
      startTime = Date.now();
      lastSentTime = Date.now();
    }
  });

  // Also listen for webkit fullscreen (for older browsers)
  document.addEventListener('webkitfullscreenchange', () => {
    const wasFullscreen = isFullscreen;
    isFullscreen = !!(document as any).webkitFullscreenElement;
    
    if (wasFullscreen !== isFullscreen) {
      sendTimeData(true);
      startTime = Date.now();
      lastSentTime = Date.now();
    }
  });

  // Send time tracking data when leaving page
  window.addEventListener('beforeunload', () => {
    sendTimeData(true);
  });

  // Send time tracking data when page loses focus
  window.addEventListener('blur', () => {
    sendTimeData(true);
  });

  // Reset timer when page gains focus
  window.addEventListener('focus', () => {
    if (!isPageVisible) {
      startTime = Date.now();
      lastSentTime = Date.now();
      isPageVisible = true;
    }
  });

  // Periodic time reporting (every 30 seconds)
  setInterval(() => {
    if (isPageVisible) {
      sendTimeData();
    }
    
    // Also check for URL changes (SPA navigation)
    if (window.location.href !== lastUrl) {
      // URL changed - send data for previous page
      sendTimeData(true);
      
      // Update tracking for new page
      lastUrl = window.location.href;
      startTime = Date.now();
      lastSentTime = Date.now();
      currentDomain = normalizeDomain(window.location.hostname);
    }
  }, 5000); // Check every 5 seconds for URL changes, but only send data every 30 seconds
}