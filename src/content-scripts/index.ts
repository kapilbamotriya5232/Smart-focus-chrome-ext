// Main content script that runs on all pages
console.log('Smart Focus Companion content script loaded');

// Listen for messages from background script
chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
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
  
  return true; // Keep message channel open for async response
});

// Helper function to normalize domain (remove www.)
function normalizeDomain(hostname: string): string {
  return hostname.replace(/^www\./, '');
}

// Track time spent on current domain
let startTime = Date.now();
let currentDomain = normalizeDomain(window.location.hostname);

// Send time tracking data when leaving page
window.addEventListener('beforeunload', () => {
  const timeSpent = Date.now() - startTime;
  if (timeSpent > 1000) { // Only track if spent more than 1 second
    chrome.runtime.sendMessage({
      type: 'TRACK_TIME',
      data: {
        domain: currentDomain,
        url: window.location.href,
        timeSpent: timeSpent,
        timestamp: new Date().toISOString()
      }
    });
  }
});

// Reset timer on navigation within same page
let lastUrl = window.location.href;
setInterval(() => {
  if (window.location.href !== lastUrl) {
    lastUrl = window.location.href;
    startTime = Date.now();
    currentDomain = normalizeDomain(window.location.hostname);
  }
}, 1000);