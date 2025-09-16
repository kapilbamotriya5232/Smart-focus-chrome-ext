# Testing Guide for Smart Focus Extension Fixes

## Prerequisites
1. Build the extension:
   ```bash
   npm run build
   ```

2. Load/Reload the extension in Chrome:
   - Open `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked" and select the `dist` folder
   - Or if already loaded, click the refresh icon on the extension card

## Test Scenarios

### 1. Focus Mode Redirect Loop Fix

**Steps to test:**
1. Open the extension popup
2. Enable a focus mode that blocks certain sites (e.g., add "facebook.com" to blocklist)
3. Try to visit the blocked site
4. You should see the intentionality prompt
5. Select "Taking a quick break" and choose 5 minutes
6. Click "Continue for 5 minutes"
7. **Expected:** You should reach the site without being redirected back to the prompt
8. After 5 minutes, try to visit the site again
9. **Expected:** You should see the intentionality prompt again

### 2. URL Parameter Preservation

**Steps to test:**
1. With focus mode enabled, try to visit a blocked site with URL parameters
   Example: `https://facebook.com/groups/123456?ref=share&param=test#section`
2. When redirected to intentionality prompt, choose to continue
3. **Expected:** You should be redirected to the exact URL with all parameters and fragments intact

### 3. Break Time Duration Selector

**Steps to test:**
1. Visit a blocked site to see the intentionality prompt
2. Select "Taking a quick break"
3. **Expected:** Duration selector should appear with options (5, 10, 15, 30 minutes, Custom)
4. Select "Custom" and enter 3 minutes
5. Click "Continue for 3 minutes"
6. **Expected:** Site should be accessible for exactly 3 minutes

### 4. Pomodoro Start Fix

**Steps to test:**
1. Open the extension popup
2. Click "🍅 Pomodoro" button
3. **Expected:** 
   - Button should show "⏳ Starting..." briefly
   - Popup should NOT close
   - Timer should appear showing countdown
   - Button should change to "⏸ Active"

### 5. Site Categorization

**Steps to test:**
1. Visit any website (e.g., github.com)
2. Open the extension popup
3. **Expected:** Current site section should appear at the top
4. Click the category dropdown (shows "Uncategorized" or current category)
5. Select "Work" from the dropdown
6. Close and reopen the popup
7. **Expected:** The site should still show as "Work" category
8. Try entering a custom category in the input field

### 6. Debug Page

**Steps to test:**
1. Get your extension ID from `chrome://extensions/`
2. Navigate to `chrome-extension://[YOUR_EXTENSION_ID]/debug.html`
3. **Expected:** Debug page should load with log viewer
4. Perform some actions (visit sites, enable focus mode, etc.)
5. Click "🔄 Refresh" on the debug page
6. **Expected:** New logs should appear
7. Test filters and search functionality
8. Click "📥 Export" to download logs as JSON

## Verification Checklist

- [ ] No redirect loops when visiting blocked sites
- [ ] "Continue to site" actually navigates to the original URL
- [ ] Break time duration is respected (site blocked again after time expires)
- [ ] Pomodoro starts without closing the popup
- [ ] Site categorization persists across popup sessions
- [ ] Debug logs are being recorded and viewable
- [ ] All URL parameters and fragments are preserved
- [ ] Temporary allows expire at the correct time

## Console Commands for Debugging

Open DevTools on any extension page and run:

```javascript
// View all stored logs
chrome.storage.local.get('debugLogs', (result) => {
  console.log('Debug Logs:', result.debugLogs);
});

// View current focus modes
chrome.storage.local.get('focusModes', (result) => {
  console.log('Focus Modes:', result.focusModes);
});

// View site categories
chrome.storage.local.get('siteCategories', (result) => {
  console.log('Site Categories:', result.siteCategories);
});

// View time tracking data
chrome.storage.local.get('siteLog', (result) => {
  console.log('Time Tracking:', result.siteLog);
});

// Clear all extension data (use carefully!)
// chrome.storage.local.clear(() => console.log('Storage cleared'));
```

## Common Issues and Solutions

### Issue: Still getting redirect loops
**Solution:** 
1. Make sure to fully reload the extension after building
2. Clear browser cache
3. Check debug logs for "Preventing redirect loop" messages

### Issue: Pomodoro timer not showing
**Solution:**
1. Check if there's already an active session in storage
2. Clear pomodoro sessions: 
   ```javascript
   chrome.storage.local.set({pomodoroSessions: []})
   ```

### Issue: Site categories not saving
**Solution:**
1. Ensure you're not on a chrome:// or extension page
2. Check that the site domain is being detected correctly in the popup

### Issue: Debug page not loading
**Solution:**
1. Verify the debug.html file is in the dist folder after build
2. Check that vite.config.ts includes the debug page in the build inputs
3. Use the correct extension ID in the URL

## Notes

- The extension uses Chrome's session storage for temporary data (like blocked URLs)
- Local storage is used for persistent data (logs, categories, time tracking)
- Temporary allows are managed in-memory and with Chrome alarms
- All times are in seconds for storage, converted to readable format for display
