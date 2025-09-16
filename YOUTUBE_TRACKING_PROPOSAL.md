# YouTube Video Tracking Implementation Proposal

## Overview
Extend Smart Focus Companion to track specific YouTube videos watched, including video details and actual watch time.

## Implementation Complexity: 6/10
(Current extension baseline: 3/10)

## Core Requirements

### 1. Data to Track
- Video ID
- Video Title  
- Channel Name
- Video Duration
- Actual Watch Time
- Watch Sessions (start/stop times)
- Completion Percentage

### 2. Technical Approach

#### A. Enhanced Content Script for YouTube
```typescript
// src/content-scripts/youtube-tracker.ts
class YouTubeTracker {
  private videoId: string | null = null;
  private videoTitle: string | null = null;
  private watchStartTime: number | null = null;
  private totalWatchTime: number = 0;
  private videoElement: HTMLVideoElement | null = null;
  
  init() {
    // Detect YouTube video pages
    this.detectVideoChange();
    this.attachVideoListeners();
    this.observeUrlChanges();
  }
  
  detectVideoChange() {
    // Extract video ID from URL
    const urlParams = new URLSearchParams(window.location.search);
    const videoId = urlParams.get('v');
    
    if (videoId !== this.videoId) {
      this.saveAndReset();
      this.videoId = videoId;
      this.extractVideoMetadata();
    }
  }
  
  attachVideoListeners() {
    const video = document.querySelector('video');
    if (video) {
      video.addEventListener('play', this.handlePlay);
      video.addEventListener('pause', this.handlePause);
      video.addEventListener('ended', this.handleEnded);
      video.addEventListener('seeked', this.handleSeek);
    }
  }
  
  extractVideoMetadata() {
    // Get title from page title or meta tags
    // Get channel from DOM elements
    // Get duration from video element
  }
}
```

#### B. Storage Structure
```typescript
interface YouTubeVideoLog {
  [date: string]: {
    [videoId: string]: {
      title: string;
      channel: string;
      duration: number;
      sessions: Array<{
        startTime: number;
        endTime: number;
        watchedSeconds: number;
      }>;
      totalWatchTime: number;
      completionPercentage: number;
      lastWatched: number;
    }
  }
}
```

#### C. Background Service Updates
- New message handlers for YouTube-specific events
- Aggregation of video watch data
- Deduplication of watch sessions

### 3. Key Challenges & Solutions

| Challenge | Solution |
|-----------|----------|
| **SPA Navigation** | Use MutationObserver to detect URL changes without page reload |
| **Video State Accuracy** | Track both video element events and visibility API |
| **Ad Detection** | Identify ad overlays and exclude from watch time |
| **Multiple Tabs** | Use tab ID + video ID as unique identifier |
| **Performance** | Batch storage updates, use throttling for frequent events |
| **Privacy** | Store only necessary data, implement data retention limits |

### 4. Implementation Steps

1. **Phase 1: Basic Tracking (2-3 days)**
   - Detect YouTube video pages
   - Track play/pause events
   - Store basic video ID and watch time

2. **Phase 2: Metadata Extraction (1-2 days)**
   - Extract video title, channel, duration
   - Handle metadata changes/updates
   - Store structured video data

3. **Phase 3: Advanced Features (2-3 days)**
   - Track seek events and actual watch patterns
   - Handle playlists and autoplay
   - Implement watch session reconstruction

4. **Phase 4: UI Integration (2-3 days)**
   - Add YouTube section to dashboard
   - Create video history view
   - Show video-specific analytics

### 5. UI/UX Considerations

#### Dashboard Additions:
- **YouTube Overview Card**: Total videos watched, total time
- **Top Videos List**: Most watched videos by time
- **Watch Patterns**: Heat map of viewing times
- **Channel Analytics**: Time per YouTube channel

#### Data Privacy:
- Option to disable YouTube tracking
- Clear YouTube history separately
- Export YouTube data

### 6. Testing Requirements

- Test with various video types (live, premiere, shorts)
- Verify accuracy with manual timing
- Test playlist navigation
- Validate ad handling
- Test with YouTube Premium (no ads)
- Performance testing with long sessions

### 7. Edge Cases to Handle

1. **Video Types**:
   - Regular videos
   - YouTube Shorts
   - Live streams
   - Premieres
   - Embedded videos

2. **User Actions**:
   - Tab switching during playback
   - Multiple YouTube tabs
   - Background playback
   - Picture-in-picture mode
   - Seeking/scrubbing

3. **YouTube Features**:
   - Autoplay
   - Playlists
   - End screen videos
   - Miniplayer
   - Theater/fullscreen modes

## Storage Impact

Estimated storage per video entry: ~200 bytes
- 50 videos/day = 10KB/day
- Monthly: ~300KB
- Yearly: ~3.6MB

Current domain-only tracking: ~50 bytes per domain
- Increase: 4x storage requirements

## Performance Impact

- Additional content script on YouTube: +5-10ms page load
- Event listeners: Minimal (< 1ms per event)
- Storage writes: Batched every 10 seconds
- Memory: ~500KB for tracker instance

## Alternative Approaches

### Simpler Option (Complexity: 4/10)
Track only:
- Video count per day
- Total YouTube watch time
- Average video duration

### Advanced Option (Complexity: 8/10)
Add:
- Category classification
- Subscription vs recommended tracking
- Watch speed tracking
- Comment/like interaction tracking

## Recommendation

Implement Phase 1-2 first (basic tracking + metadata) to validate the approach, then expand based on user feedback. This provides valuable insights while maintaining reasonable complexity.

The 6/10 complexity rating reflects:
- Moderate technical challenge
- Good leverage of existing infrastructure
- Manageable scope with clear phases
- Well-understood problem domain (YouTube's structure is documented)
