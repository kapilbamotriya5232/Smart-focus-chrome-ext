
import { createRoot } from 'react-dom/client';
import IntentionalityPrompt from './Prompt';
import '../../index.css';

// Get URL parameters
const urlParams = new URLSearchParams(window.location.search);
const originalUrl = urlParams.get('url') || '';
const domain = urlParams.get('domain') || '';

const handleProceed = async () => {
  // Allow site temporarily and redirect
  chrome.runtime.sendMessage({
    type: 'ALLOW_SITE_TEMPORARILY',
    domain: domain
  }, (response) => {
    if (response?.success && response?.allowed) {
      // Wait a bit to ensure the temporary allow is registered
      setTimeout(() => {
        window.location.href = originalUrl;
      }, 100);
    } else {
      console.error('Failed to allow site temporarily', response);
    }
  });
};

const handleBlock = () => {
  // Go back or close tab
  if (window.history.length > 1) {
    window.history.back();
  } else {
    window.close();
  }
};

const handleSaveLater = () => {
  // Save to view later list
  chrome.runtime.sendMessage({
    type: 'SAVE_FOR_LATER',
    data: {
      url: originalUrl,
      domain: domain,
      title: document.title,
      timestamp: new Date().toISOString()
    }
  }, () => {
    handleBlock();
  });
};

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
