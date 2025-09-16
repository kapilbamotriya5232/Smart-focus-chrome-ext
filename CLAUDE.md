# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Smart Focus Companion is a Chrome extension built with React + TypeScript + Vite that helps users maintain focus through intentional browsing, time tracking, and productivity features. The extension includes:

- **Focus Modes**: Allow/blocklist functionality for controlling site access
- **Intentionality Prompts**: When blocked sites are accessed, users must provide a reason to continue
- **Time Tracking**: Automatic tracking of time spent on different domains with categorization
- **YouTube Tracking**: Detailed tracking of YouTube video watching including completion percentage, watch sessions, and channel analytics
- **Analytics Dashboard**: Visual insights into browsing habits with customizable categories and YouTube-specific analytics

## Development Commands

```bash
# Development
npm run dev          # Start development server with hot reload
npm run build        # Build extension for production
npm run lint         # Run ESLint
npm run preview      # Preview built extension

# Extension Loading
# After building:
# 1. Open chrome://extensions/
# 2. Enable "Developer mode"
# 3. Click "Load unpacked" and select the dist/ folder
```

## Architecture Overview

### Core Structure
- **Background Service Worker** (`src/background/index.ts`): Handles tab tracking, focus mode enforcement, storage management, and inter-component communication
- **Content Scripts** (`src/content-scripts/`): Injected into web pages for time tracking and user interactions
- **Extension Pages** (`src/pages/`): React-based UI components for popup, options, dashboard, and debug interfaces
- **Intentionality Prompt** (`src/content-scripts/intentionality-prompt/`): Modal component shown when accessing blocked sites

### Key Components

#### Background Service (`src/background/index.ts`)
- **TabInfo tracking**: Monitors active tab changes and calculates time spent per domain
- **FocusMode enforcement**: Blocks/allows sites based on configured rules without using declarativeNetRequest
- **Temporary allows**: Manages time-limited site access when users proceed through prompts
- **Message handling**: Processes communications from content scripts and extension pages
- **Persistent alarms**: Handles scheduled focus modes and cleanup tasks

#### Storage Management (`src/utils/storage.ts`)
- Centralized Chrome storage API wrapper
- Manages: time logs, YouTube logs, focus modes, site categories, settings, saved URLs
- Data formats:
  - Site logs: `siteLog[date][domain] = seconds`
  - YouTube logs: `youtubeLog[date][videoId] = YouTubeVideoEntry`
- Categories: Work, Education, Social Media, Entertainment, Shopping, News (all customizable)

#### Logging System (`src/utils/logger.ts`)
- Categorized logging with levels (DEBUG, INFO, WARN, ERROR)
- Persistent storage of debug logs for debugging
- Format: `[timestamp] [level] [category] message`

### Extension Pages Build Configuration
The Vite build creates multiple entry points for different extension interfaces:
- `popup.html` → Extension toolbar popup
- `options.html` → Extension settings page
- `dashboard.html` → Analytics and insights
- `debug.html` → Debug log viewer
- `intentionality-prompt.html` → Blocking prompt interface

### Focus Mode Implementation
- **No declarativeNetRequest**: Uses manual tab change detection instead of network blocking
- **Redirect approach**: Blocked sites redirect to intentionality prompt with original URL preserved
- **Temporary allows**: In-memory map with expiry timestamps, cleaned up via Chrome alarms
- **Loop prevention**: Tracks redirected tabs to prevent infinite redirect loops

### Time Tracking System
- **Dual tracking**: Background service tracks active tabs + content scripts report visibility changes
- **Enhanced visibility tracking**: Handles page visibility API, fullscreen changes, and window focus/blur events
- **Periodic reporting**: Sends time data every 30 seconds to prevent data loss
- **Validation**: Duration must be >5 seconds and <24 hours
- **Deduplication**: Prevents multiple time entries from overlapping sources
- **Pause detection**: Stops tracking when browser loses focus or goes idle
- **Domain Normalization**: Automatically strips 'www.' prefix to treat www and non-www domains as identical

### YouTube Tracking System (`src/content-scripts/youtube-tracker.ts`)
- **Video detection**: Automatically detects YouTube video pages including regular videos and Shorts
- **Metadata extraction**: Captures video title, channel name, duration, and video ID
- **Session tracking**: Tracks individual watch sessions with play/pause/seek handling
- **Completion percentage**: Calculates how much of each video was watched
- **SPA navigation**: Handles YouTube's single-page application navigation
- **Data aggregation**: Groups videos by date and aggregates watch time across sessions
- **Error resilience**: Handles extension context invalidation gracefully

## Important Implementation Details

### URL Preservation
When redirecting to intentionality prompts, complete URLs (including parameters and fragments) are preserved in Chrome session storage using the pattern `blocked_url_${tabId}`.

### Message Communication
The background service handles these message types:
- `GET_CURRENT_TAB`: Returns active tab info
- `SET_FOCUS_MODE`: Updates current focus mode
- `ALLOW_SITE_TEMPORARILY`: Grants time-limited access
- `START_POMODORO`: (Commented out - feature disabled)
- `LOG_INTENTIONAL_ACCESS`: Records user decisions
- `TRACK_TIME`: Accepts time data from content scripts
- `YOUTUBE_VIDEO_EVENT`: Processes YouTube video tracking data from youtube-tracker content script

### Development vs Production Logging
Debug logs are only stored in development mode. The logger checks for development environment to avoid storage bloat in production.

### Chrome Extension Permissions
Required permissions: storage, activeTab, tabs, alarms, idle, notifications, declarativeNetRequest, host_permissions for all URLs.

### Recent Updates (2025)

#### Removed Features
- **Pomodoro Timer**: All Pomodoro functionality has been commented out but preserved in code for potential future use
- **Focus Mode Stopwatch**: Previously displayed elapsed time when focus mode was active - now removed for cleaner UI
- **General Settings Tab**: Removed from options page - settings now only contains Focus Modes and Site Categories
- **Productivity Goal Display**: Removed goal display from popup footer

#### Current Features (January 2025)
- **Date Selector in Dashboard**: Custom date picker allows viewing analytics for specific dates
- **Refresh Button**: Manual data refresh button in dashboard header
- **Editable Categories**: Full CRUD operations for site categories in settings
- **YouTube Analytics Tab**:
  - Separate tab in dashboard for YouTube-specific analytics
  - Shows total videos watched, watch time, and average completion percentage
  - Lists most watched videos with clickable links to YouTube
  - Displays top channels by watch time
  - Distinguishes between regular videos and Shorts
- **Improved Dashboard**:
  - Only 3 stat cards: Total Time, Most Time Spent On, Focus Mode Time
  - Removed top sites graph, kept only detailed breakdown list
  - Daily trend chart only shows on weekly/monthly views
  - "No data available for this date" message for empty dates
- **Enhanced Time Tracking**:
  - Handles fullscreen mode properly (especially important for video sites)
  - Tracks time during page visibility changes
  - Periodic data synchronization every 30 seconds
- **Domain Normalization**: Treats www and non-www domains as identical (e.g., instagram.com and www.instagram.com are tracked together)
- **Smart Domain Truncation**: Long domain names in popup are truncated at 20 characters with ellipsis for better UI

## Testing and Debugging

Refer to `TESTING_GUIDE.md` and `DEBUGGING_GUIDE.md` for comprehensive testing scenarios and debugging procedures. The extension includes a debug page accessible at `chrome-extension://[extension-id]/debug.html` with real-time log viewing.

## Common Development Patterns

### Adding New Storage Items
1. Update types in `src/types/index.ts`
2. Add getter/setter methods in `src/utils/storage.ts`
3. Handle in background service message listener if needed

### Managing Categories
1. Categories are fully editable in Settings > Site Categories
2. Each category has: name, color, productivity flag, and domain list
3. Default categories: Work, Education, Social Media, Entertainment, Shopping, News
4. Categories can be added, edited, and deleted through the UI

### Creating New Extension Pages
1. Add HTML file to root directory
2. Create React component in `src/pages/[PageName]/`
3. Update `vite.config.ts` build inputs
4. Add to `manifest.json` web_accessible_resources if needed

### Focus Mode Modifications
1. Update FocusMode interface in types
2. Modify shouldBlockSite logic in background service
3. Update focus mode management UI in popup/options

The codebase follows React functional component patterns with TypeScript strict mode. Always run `npm run lint` before committing changes.