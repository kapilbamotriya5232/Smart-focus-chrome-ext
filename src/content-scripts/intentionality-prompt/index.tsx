import { createRoot } from 'react-dom/client';
import IntentionalityPrompt from './Prompt';
import '../../index.css';

// Get URL parameters
const urlParams = new URLSearchParams(window.location.search);
const tabId = urlParams.get('tabId');
const domain = urlParams.get('domain') || '';

// Function to get the original URL from session storage
const getOriginalUrl = async (): Promise<string> => {
  if (!tabId) return '';
  
  try {
    const result = await chrome.storage.session.get(`blocked_url_${tabId}`);
    const url = result[`blocked_url_${tabId}`];
    
    if (url) {
      // Don't remove yet - we might need it for retries
      return url;
    }
  } catch (error) {
    console.error('Error getting original URL:', error);
  }
  
  return '';
};

const handleProceed = async (minutes: number = 5, reason?: string) => {
  const originalUrl = await getOriginalUrl();
  
  if (!originalUrl) {
    console.error('No original URL found');
    alert('Could not find the original URL. Please try navigating to the site again.');
    return;
  }

  // Log the intentional access
  if (reason) {
    await chrome.runtime.sendMessage({
      type: 'LOG_INTENTIONAL_ACCESS',
      data: {
        url: originalUrl,
        domain: domain,
        reason: reason,
        timestamp: new Date().toISOString()
      },
      tabId: tabId ? parseInt(tabId) : undefined
    });
  }

  // Allow site temporarily with specified minutes
  chrome.runtime.sendMessage({
    type: 'ALLOW_SITE_TEMPORARILY',
    domain: domain,
    tabId: tabId ? parseInt(tabId) : undefined,
    minutes: minutes
  }, async (response) => {
    if (response?.success && response?.allowed) {
      // Clean up session storage now that we're proceeding
      if (tabId) {
        await chrome.storage.session.remove(`blocked_url_${tabId}`);
      }
      
      // Small delay to ensure the temporary allow is registered
      setTimeout(() => {
        window.location.href = originalUrl;
      }, 200);
    } else {
      console.error('Failed to allow site temporarily', response);
      alert('Failed to allow site access. Please try again.');
    }
  });
};

const handleBlock = () => {
  // Go back or close tab
  if (window.history.length > 2) {
    window.history.go(-2); // Go back 2 steps to skip the redirect
  } else if (window.history.length > 1) {
    window.history.back();
  } else {
    window.close();
  }
};

const handleSaveLater = async () => {
  const originalUrl = await getOriginalUrl();
  
  // Save to view later list
  chrome.runtime.sendMessage({
    type: 'SAVE_FOR_LATER',
    data: {
      url: originalUrl || '',
      domain: domain,
      title: document.title,
      timestamp: new Date().toISOString()
    }
  }, () => {
    handleBlock();
  });
};

// Initialize the app after getting the original URL
(async () => {
  const originalUrl = await getOriginalUrl();
  
  const container = document.getElementById('root');
  if (container) {
    const root = createRoot(container);
    root.render(
      <IntentionalityPrompt
        originalUrl={originalUrl}
        domain={domain}
        onProceed={handleProceed}
        onBlock={handleBlock}
        onSaveLater={handleSaveLater}
      />
    );
  }
})();
