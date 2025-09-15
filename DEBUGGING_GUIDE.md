# Chrome Extension Debugging Guide

## 📍 Where to Find Logs

### 1. Background Service Worker Logs
- **Location**: Chrome Extensions Page → Your Extension → "Service Worker" link
- **How to access**:
  1. Open Chrome and navigate to `chrome://extensions/`
  2. Enable "Developer mode" (top right toggle)
  3. Find your extension
  4. Click on "Service Worker" or "Inspect views: service worker"
- **What you'll see**: 
  - All logs from `src/background/index.ts`
  - Network requests made by the background script
  - Chrome API calls and responses
  - Time tracking logs with domains and durations

### 2. Popup Logs
- **Location**: Extension Popup DevTools
- **How to access**:
  1. Right-click on your extension icon in Chrome toolbar
  2. Select "Inspect popup"
  3. DevTools will open showing the popup's console
- **What you'll see**:
  - Logs from `src/pages/Popup/Popup.tsx`
  - React component lifecycle events
  - Storage read/write operations
  - Pomodoro timer updates

### 3. Content Script Logs
- **Location**: Regular webpage console
- **How to access**:
  1. Open any webpage where your extension is active
  2. Press F12 or right-click → "Inspect"
  3. Go to Console tab
  4. Look for logs starting with "Smart Focus Companion"
- **What you'll see**:
  - Time tracking from content script
  - Page navigation events
  - Messages sent to background script

### 4. Intentionality Prompt Logs
- **Location**: Prompt page console
- **How to access**:
  1. When redirected to the intentionality prompt
  2. Press F12 to open DevTools
  3. Check Console tab
- **What you'll see**:
  - URL parameters (blocked domain, original URL)
  - User interaction events
  - Temporary allow requests

### 5. Dashboard Logs
- **Location**: Dashboard page console
- **How to access**:
  1. Open the dashboard from extension popup
  2. Press F12 to open DevTools
  3. Check Console tab
- **What you'll see**:
  - Data processing logs
  - Chart rendering events
  - Storage data retrieval

## 🔍 Debug Log System

With the new logging system, logs are automatically categorized and stored:

### Log Levels
- **DEBUG**: Detailed information for debugging (only in development)
- **INFO**: General information about operations
- **WARN**: Warning messages for potential issues
- **ERROR**: Error messages with stack traces

### Log Format
```
[2024-01-15T10:30:45.123Z] [INFO] [TimeTracking] Started tracking tab
{
  domain: "github.com",
  startTime: "2024-01-15T10:30:45.123Z"
}
```

### Viewing Historical Logs
Open the background service worker console and run:
```javascript
// Get the last 100 log entries
chrome.storage.local.get('debugLogs', (result) => {
  console.table(result.debugLogs);
});
```

## 🐛 Common Issues & Solutions

### Issue 1: Pomodoro Not Starting
**Fixed in latest update**
- **Problem**: Popup closed before message was processed
- **Solution**: Added async handling with callback confirmation
- **Debug steps**:
  1. Check Service Worker console for "Pomodoro" logs
  2. Look for "Pomodoro session started successfully" message
  3. Check for notification permission errors

### Issue 2: Focus Mode Override Not Working
**Fixed in latest update**
- **Problem**: Race condition between allowing site and redirecting
- **Solution**: Implemented temporary allow list with expiry timestamps
- **Debug steps**:
  1. Check Service Worker console for "TemporaryAllow" logs
  2. Verify domain is added to temporary allow list
  3. Check expiry time in logs

### Issue 3: Inaccurate Time Tracking
**Fixed in latest update**
- **Problems identified**:
  - Missing TRACK_TIME message handler
  - Duplicate tracking from multiple sources
  - No validation for unrealistic durations
- **Solutions implemented**:
  - Added TRACK_TIME handler in background
  - Added tracking pause flag to prevent duplicates
  - Validation: duration > 5 seconds and < 24 hours
- **Debug steps**:
  1. Check "TimeTracking" logs in Service Worker
  2. Look for "Time entry saved" messages with durations
  3. Verify domains and durations are reasonable

## 📊 Real-time Debugging

### Monitor Tab Changes
In Service Worker console:
```javascript
// Watch tab changes in real-time
chrome.tabs.onActivated.addListener((activeInfo) => {
  console.log('Tab activated:', activeInfo);
});
```

### Monitor Storage Changes
```javascript
// Watch storage updates
chrome.storage.onChanged.addListener((changes, namespace) => {
  for (let [key, { oldValue, newValue }] of Object.entries(changes)) {
    console.log(`Storage key "${key}" changed:`, {
      old: oldValue,
      new: newValue
    });
  }
});
```

### Check Current Tracking State
```javascript
// Send message to get current tracking state
chrome.runtime.sendMessage({type: 'GET_CURRENT_TAB'}, (response) => {
  console.log('Current tracked tab:', response.tab);
});
```

### View Today's Time Data
```javascript
// Get today's tracking data
chrome.storage.local.get('siteLog', (result) => {
  const today = new Date().toISOString().split('T')[0];
  console.table(result.siteLog[today]);
});
```

## 🛠️ Development Tips

### 1. Enable Verbose Logging
Temporarily modify `src/utils/logger.ts`:
```typescript
private isDevelopment = true; // Force development mode
```

### 2. Clear All Data
In any extension console:
```javascript
// Clear all storage
chrome.storage.local.clear(() => {
  console.log('Storage cleared');
});

// Clear just logs
chrome.storage.local.remove('debugLogs');
```

### 3. Test Focus Mode Blocking
```javascript
// Manually trigger focus mode
chrome.runtime.sendMessage({
  type: 'SET_FOCUS_MODE',
  focusMode: {
    id: 'test',
    name: 'Test Mode',
    type: 'blocklist',
    urls: ['facebook.com', 'twitter.com'],
    isActive: true
  }
});
```

### 4. Simulate Pomodoro End
```javascript
// Create alarm to end pomodoro in 1 minute
chrome.alarms.create('pomodoro-end', { delayInMinutes: 0.1 });
```

## 🔄 Reload & Test Workflow

1. **Make code changes**
2. **Reload extension**:
   - Go to `chrome://extensions/`
   - Click refresh icon on your extension
3. **Clear previous logs** (optional):
   ```javascript
   chrome.storage.local.remove('debugLogs');
   ```
4. **Test your changes**:
   - Open new tabs
   - Switch between sites
   - Trigger focus modes
   - Start Pomodoro sessions
5. **Check logs** in appropriate console (see sections above)

## 📈 Performance Monitoring

### Check Memory Usage
1. Go to `chrome://extensions/`
2. Click "Memory footprint" link
3. Monitor your extension's memory usage

### Profile Background Script
1. Open Service Worker DevTools
2. Go to Performance tab
3. Start recording
4. Perform actions (tab switches, etc.)
5. Stop recording and analyze

## 🚨 Error Tracking

All errors are automatically logged with stack traces. To find errors:

1. **In any console**, filter by error level:
   - Chrome DevTools → Console → Filter → Errors only

2. **Search storage for errors**:
   ```javascript
   chrome.storage.local.get('debugLogs', (result) => {
     const errors = result.debugLogs.filter(log => log.level === 'ERROR');
     console.table(errors);
   });
   ```

## 📝 Validation Checks

The extension now includes several validation checks:

- **Time Duration**: Must be > 5 seconds and < 24 hours
- **Domain Extraction**: Validates URL format
- **Tab Changes**: Prevents duplicate tracking
- **Temporary Allows**: Auto-expires after 5 minutes
- **Message Handling**: Try-catch blocks with error reporting

## 🔗 Useful Chrome URLs

- `chrome://extensions/` - Manage extensions
- `chrome://extensions/shortcuts` - Keyboard shortcuts
- `chrome://chrome-urls/` - All Chrome internal URLs
- `chrome://inspect/#service-workers` - All service workers

## 💡 Quick Fixes

### Extension Not Working?
1. Check if extension is enabled in `chrome://extensions/`
2. Reload the extension
3. Check Service Worker status (should say "Active")
4. Look for errors in Service Worker console

### Time Not Tracking?
1. Check "TimeTracking" logs in Service Worker
2. Verify domain is not chrome:// or extension://
3. Check if tracking is paused (idle state)
4. Verify duration validation (> 5 seconds)

### Popup Not Opening?
1. Check for JavaScript errors in popup console
2. Verify manifest.json has correct popup path
3. Try disabling and re-enabling extension

### Focus Mode Not Blocking?
1. Check "FocusMode" logs in Service Worker
2. Verify declarativeNetRequest permissions
3. Check if domain is temporarily allowed
4. Verify focus mode is active in storage

## 📊 Data Inspection Queries

```javascript
// Get all stored data
chrome.storage.local.get(null, (data) => {
  console.log('All storage data:', data);
});

// Get specific day's tracking
const date = '2024-01-15'; // YYYY-MM-DD format
chrome.storage.local.get('siteLog', (result) => {
  console.table(result.siteLog[date]);
});

// Get active focus modes
chrome.storage.local.get('focusModes', (result) => {
  const active = result.focusModes.filter(m => m.isActive);
  console.log('Active focus modes:', active);
});

// Get Pomodoro sessions
chrome.storage.local.get('pomodoroSessions', (result) => {
  console.table(result.pomodoroSessions);
});
```

---

This guide should help you effectively debug and monitor your Chrome extension. Remember to check the appropriate console based on which part of the extension you're debugging!
