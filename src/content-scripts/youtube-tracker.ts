// Simple console logger for content scripts (no external dependencies)
const logger = {
  info: (context: string, message: string, data?: any) => {
    console.log(`[YT-Tracker] [${context}] ${message}`, data || '');
  },
  debug: (context: string, message: string, data?: any) => {
    // Only log debug in development
    if (location.hostname === 'localhost' || location.protocol === 'file:') {
      console.log(`[YT-Tracker-Debug] [${context}] ${message}`, data || '');
    }
  },
  warn: (context: string, message: string, data?: any) => {
    console.warn(`[YT-Tracker] [${context}] ${message}`, data || '');
  },
  error: (context: string, message: string, error?: any) => {
    console.error(`[YT-Tracker] [${context}] ${message}`, error || '');
  }
};

interface VideoSession {
  startTime: number;
  endTime?: number;
  watchedSeconds: number;
}

class YouTubeTracker {
  private videoId: string | null = null;
  private videoTitle: string | null = null;
  private channelName: string | null = null;
  private videoDuration: number = 0;
  private watchStartTime: number | null = null;
  private totalWatchTime: number = 0;
  private videoElement: HTMLVideoElement | null = null;
  private isTracking: boolean = false;
  private currentSession: VideoSession | null = null;
  private observer: MutationObserver | null = null;
  private updateInterval: NodeJS.Timeout | null = null;
  
  constructor() {
    this.init();
  }
  
  private init() {
    logger.info('YouTubeTracker', 'Initializing YouTube tracker');
    
    // Start tracking if we're on a video page
    if (this.isVideoPage()) {
      this.startTracking();
    }
    
    // Observe URL changes for SPA navigation
    this.observeUrlChanges();
    
    // Set up periodic data sending
    this.setupPeriodicUpdate();
  }
  
  private isVideoPage(): boolean {
    return window.location.pathname === '/watch' || 
           window.location.pathname.startsWith('/shorts/');
  }
  
  private observeUrlChanges() {
    // YouTube is a SPA, so we need to detect navigation without page reload
    let lastUrl = location.href;
    
    this.observer = new MutationObserver(() => {
      const currentUrl = location.href;
      if (currentUrl !== lastUrl) {
        lastUrl = currentUrl;
        this.handleUrlChange();
      }
    });
    
    this.observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }
  
  private handleUrlChange() {
    logger.debug('YouTubeTracker', 'URL changed', { url: window.location.href });
    
    // Save current video data if tracking
    if (this.isTracking) {
      this.stopTracking();
    }
    
    // Start tracking new video if on video page
    if (this.isVideoPage()) {
      // Wait a bit for the page to load
      setTimeout(() => this.startTracking(), 500);
    }
  }
  
  private startTracking() {
    const videoId = this.extractVideoId();
    if (!videoId) {
      logger.warn('YouTubeTracker', 'Could not extract video ID');
      return;
    }
    
    // Don't restart tracking for the same video
    if (videoId === this.videoId && this.isTracking) {
      return;
    }
    
    this.videoId = videoId;
    this.isTracking = true;
    this.totalWatchTime = 0;
    
    logger.info('YouTubeTracker', 'Started tracking video', { videoId });
    
    // Find video element and attach listeners
    this.attachVideoListeners();
    
    // Extract metadata
    setTimeout(() => this.extractVideoMetadata(), 1000);
  }
  
  private stopTracking() {
    if (!this.isTracking) return;
    
    logger.info('YouTubeTracker', 'Stopping video tracking', { 
      videoId: this.videoId,
      totalWatchTime: this.totalWatchTime 
    });
    
    // End current session
    if (this.currentSession) {
      this.endSession();
    }
    
    // Send final data
    this.sendVideoData();
    
    // Clean up
    this.isTracking = false;
    this.videoId = null;
    this.videoTitle = null;
    this.channelName = null;
    this.videoDuration = 0;
    this.totalWatchTime = 0;
    this.currentSession = null;
    
    if (this.videoElement) {
      this.detachVideoListeners();
      this.videoElement = null;
    }
  }
  
  private extractVideoId(): string | null {
    const urlParams = new URLSearchParams(window.location.search);
    const videoId = urlParams.get('v');
    
    if (videoId) return videoId;
    
    // Check for shorts
    const shortsMatch = window.location.pathname.match(/\/shorts\/([^/?]+)/);
    return shortsMatch ? shortsMatch[1] : null;
  }
  
  private attachVideoListeners() {
    const video = document.querySelector('video.html5-main-video, video') as HTMLVideoElement;
    if (!video) {
      logger.warn('YouTubeTracker', 'Video element not found');
      setTimeout(() => this.attachVideoListeners(), 1000);
      return;
    }
    
    this.videoElement = video;
    
    // Remove any existing listeners first
    this.detachVideoListeners();
    
    // Add event listeners
    this.videoElement.addEventListener('play', this.handlePlay);
    this.videoElement.addEventListener('pause', this.handlePause);
    this.videoElement.addEventListener('ended', this.handleEnded);
    this.videoElement.addEventListener('seeked', this.handleSeeked);
    
    // Check if video is already playing
    if (!this.videoElement.paused) {
      this.handlePlay();
    }
  }
  
  private detachVideoListeners() {
    if (!this.videoElement) return;
    
    this.videoElement.removeEventListener('play', this.handlePlay);
    this.videoElement.removeEventListener('pause', this.handlePause);
    this.videoElement.removeEventListener('ended', this.handleEnded);
    this.videoElement.removeEventListener('seeked', this.handleSeeked);
  }
  
  private handlePlay = () => {
    logger.debug('YouTubeTracker', 'Video play event');
    
    if (!this.currentSession) {
      this.currentSession = {
        startTime: Date.now(),
        watchedSeconds: 0
      };
      this.watchStartTime = Date.now();
    }
  };
  
  private handlePause = () => {
    logger.debug('YouTubeTracker', 'Video pause event');
    this.endSession();
  };
  
  private handleEnded = () => {
    logger.debug('YouTubeTracker', 'Video ended event');
    this.endSession();
  };
  
  private handleSeeked = () => {
    logger.debug('YouTubeTracker', 'Video seeked event');
    // End current session and start a new one if playing
    if (this.currentSession) {
      this.endSession();
      if (this.videoElement && !this.videoElement.paused) {
        this.handlePlay();
      }
    }
  };
  
  private endSession() {
    if (!this.currentSession || !this.watchStartTime) return;
    
    const watchDuration = (Date.now() - this.watchStartTime) / 1000; // Convert to seconds
    this.currentSession.endTime = Date.now();
    this.currentSession.watchedSeconds = watchDuration;
    this.totalWatchTime += watchDuration;
    
    logger.debug('YouTubeTracker', 'Session ended', {
      videoId: this.videoId,
      sessionDuration: watchDuration,
      totalWatchTime: this.totalWatchTime
    });
    
    this.currentSession = null;
    this.watchStartTime = null;
  }
  
  private extractVideoMetadata() {
    try {
      // Get video title - try multiple selectors
      const titleElement = document.querySelector('h1.ytd-video-primary-info-renderer yt-formatted-string, h1.title yt-formatted-string, #title h1, h1.ytd-watch-metadata yt-formatted-string');
      if (titleElement) {
        this.videoTitle = titleElement.textContent?.trim() || null;
      }
      
      // Get channel name
      const channelElement = document.querySelector('#channel-name a, #owner #channel-name yt-formatted-string, ytd-channel-name yt-formatted-string');
      if (channelElement) {
        this.channelName = channelElement.textContent?.trim() || null;
      }
      
      // Get video duration from video element
      if (this.videoElement) {
        this.videoDuration = this.videoElement.duration || 0;
      }
      
      logger.info('YouTubeTracker', 'Extracted metadata', {
        title: this.videoTitle,
        channel: this.channelName,
        duration: this.videoDuration
      });
      
    } catch (error) {
      logger.error('YouTubeTracker', 'Error extracting metadata', error);
    }
  }
  
  private setupPeriodicUpdate() {
    // Send data every 10 seconds if actively watching
    this.updateInterval = setInterval(() => {
      if (this.isTracking && this.currentSession) {
        // Update current session watch time
        if (this.watchStartTime) {
          const currentWatchTime = (Date.now() - this.watchStartTime) / 1000;
          this.currentSession.watchedSeconds = currentWatchTime;
        }
        this.sendVideoData();
      }
    }, 10000);
  }
  
  private sendVideoData() {
    // Don't send if no video ID or no watch time
    const currentWatchTime = this.totalWatchTime + (this.currentSession?.watchedSeconds || 0);
    if (!this.videoId || currentWatchTime < 0.5) return;
    
    const data = {
      videoId: this.videoId,
      title: this.videoTitle || 'Unknown Title',
      channel: this.channelName || 'Unknown Channel',
      duration: this.videoDuration,
      watchTime: currentWatchTime,
      completionPercentage: this.videoDuration > 0 
        ? (currentWatchTime / this.videoDuration) * 100 
        : 0,
      timestamp: Date.now(),
      isShort: window.location.pathname.startsWith('/shorts/')
    };
    
    logger.info('YouTubeTracker', 'Sending video data', data);
    
    // Use try-catch for better error handling
    try {
      chrome.runtime.sendMessage({
        type: 'YOUTUBE_VIDEO_EVENT',
        data
      }).then(() => {
        logger.debug('YouTubeTracker', 'Video data sent successfully');
      }).catch(error => {
        // This is expected if the extension context is invalidated
        if (error?.message?.includes('Extension context invalidated')) {
          logger.debug('YouTubeTracker', 'Extension reloaded, data not sent');
        } else {
          logger.error('YouTubeTracker', 'Error sending video data', error);
        }
      });
    } catch (error) {
      logger.error('YouTubeTracker', 'Failed to send message', error);
    }
  }
  
  public destroy() {
    logger.info('YouTubeTracker', 'Destroying tracker');
    
    // Stop tracking
    this.stopTracking();
    
    // Clean up observer
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    
    // Clear interval
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }
  }
}

// Wrap everything in a function to avoid top-level execution errors
(function() {
  // Check if extension context is valid
  let extensionValid = true;
  try {
    chrome.runtime.getURL('/');
  } catch (e) {
    console.warn('[YT-Tracker] Extension context already invalidated, skipping initialization');
    extensionValid = false;
    return;
  }

  // Only initialize on YouTube domains and if extension is valid
  if (extensionValid && window.location.hostname.includes('youtube.com')) {
    logger.info('YouTubeTracker', 'Initializing on YouTube domain');
    
    // Wait for DOM to be ready before initializing
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        const tracker = new YouTubeTracker();
        
        // Store tracker instance for cleanup
        (window as any).__youtubeTracker = tracker;
        
        // Clean up on page unload
        window.addEventListener('beforeunload', () => {
          tracker.destroy();
        });
      });
    } else {
      // DOM already loaded
      const tracker = new YouTubeTracker();
      
      // Store tracker instance for cleanup
      (window as any).__youtubeTracker = tracker;
      
      // Clean up on page unload
      window.addEventListener('beforeunload', () => {
        tracker.destroy();
      });
    }
  } else if (!window.location.hostname.includes('youtube.com')) {
    logger.debug('YouTubeTracker', 'Not on YouTube domain, skipping initialization');
  }
})();