import type { Settings, FocusMode, SiteLog, ViewLaterItem, PomodoroSession, SiteCategory, YouTubeVideoLog } from '../types';

const DEFAULT_SETTINGS: Settings = {
  pomodoro: {
    focusMinutes: 25,
    breakMinutes: 5,
    longBreakMinutes: 15,
    longBreakInterval: 4,
  },
  notifications: {
    soundEnabled: true,
    desktopEnabled: true,
  },
  theme: 'auto',
  productivityTarget: 8,
};

export class StorageManager {
  static async get<T>(key: string): Promise<T | null> {
    try {
      const result = await chrome.storage.local.get(key);
      return result[key] || null;
    } catch (error) {
      console.error('Storage get error:', error);
      return null;
    }
  }

  static async set<T>(key: string, value: T): Promise<void> {
    try {
      await chrome.storage.local.set({ [key]: value });
    } catch (error) {
      console.error('Storage set error:', error);
    }
  }

  static async getSettings(): Promise<Settings> {
    const settings = await this.get<Settings>('settings');
    return { ...DEFAULT_SETTINGS, ...settings };
  }

  static async setSettings(settings: Partial<Settings>): Promise<void> {
    const currentSettings = await this.getSettings();
    await this.set('settings', { ...currentSettings, ...settings });
  }

  static async getFocusModes(): Promise<FocusMode[]> {
    return (await this.get<FocusMode[]>('focusModes')) || [];
  }

  static async setFocusModes(modes: FocusMode[]): Promise<void> {
    await this.set('focusModes', modes);
  }

  static async getSiteLog(): Promise<SiteLog> {
    return (await this.get<SiteLog>('siteLog')) || {};
  }

  static async setSiteLog(log: SiteLog): Promise<void> {
    await this.set('siteLog', log);
  }

  static async addTimeEntry(domain: string, duration: number): Promise<void> {
    const siteLog = await this.getSiteLog();
    const today = new Date().toISOString().split('T')[0];
    
    if (!siteLog[today]) {
      siteLog[today] = {};
    }
    
    siteLog[today][domain] = (siteLog[today][domain] || 0) + duration;
    await this.setSiteLog(siteLog);
  }

  static async getViewLaterList(): Promise<ViewLaterItem[]> {
    return (await this.get<ViewLaterItem[]>('viewLaterList')) || [];
  }

  static async setViewLaterList(items: ViewLaterItem[]): Promise<void> {
    await this.set('viewLaterList', items);
  }

  static async getPomodoroSessions(): Promise<PomodoroSession[]> {
    return (await this.get<PomodoroSession[]>('pomodoroSessions')) || [];
  }

  static async setPomodoroSessions(sessions: PomodoroSession[]): Promise<void> {
    await this.set('pomodoroSessions', sessions);
  }

  static async getSiteCategories(): Promise<SiteCategory[]> {
    const defaultCategories: SiteCategory[] = [
      {
        id: 'work',
        name: 'Work',
        color: '#22c55e',
        domains: ['github.com', 'stackoverflow.com', 'docs.google.com', 'gitlab.com'],
        isProductive: true,
      },
      {
        id: 'education',
        name: 'Education',
        color: '#3b82f6',
        domains: ['coursera.org', 'udemy.com', 'khan.org', 'edx.org'],
        isProductive: true,
      },
      {
        id: 'social',
        name: 'Social Media',
        color: '#f59e0b',
        domains: ['twitter.com', 'facebook.com', 'instagram.com', 'linkedin.com'],
        isProductive: false,
      },
      {
        id: 'entertainment',
        name: 'Entertainment',
        color: '#ef4444',
        domains: ['youtube.com', 'netflix.com', 'twitch.tv', 'reddit.com'],
        isProductive: false,
      },
      {
        id: 'shopping',
        name: 'Shopping',
        color: '#8b5cf6',
        domains: ['amazon.com', 'ebay.com', 'aliexpress.com'],
        isProductive: false,
      },
      {
        id: 'news',
        name: 'News',
        color: '#06b6d4',
        domains: ['cnn.com', 'bbc.com', 'reuters.com'],
        isProductive: false,
      },
    ];
    
    return (await this.get<SiteCategory[]>('siteCategories')) || defaultCategories;
  }

  static async setSiteCategories(categories: SiteCategory[]): Promise<void> {
    await this.set('siteCategories', categories);
  }

  static async getCurrentSession() {
    return await this.get('currentSession');
  }

  static async setCurrentSession(session: any): Promise<void> {
    await this.set('currentSession', session);
  }

  static async clearCurrentSession(): Promise<void> {
    await chrome.storage.local.remove('currentSession');
  }

  static async getSavedUrls(): Promise<any[]> {
    return (await this.get<any[]>('savedUrls')) || [];
  }

  static async setSavedUrls(urls: any[]): Promise<void> {
    await this.set('savedUrls', urls);
  }

  static async getYouTubeLog(): Promise<YouTubeVideoLog> {
    return (await this.get<YouTubeVideoLog>('youtubeLog')) || {};
  }

  static async setYouTubeLog(log: YouTubeVideoLog): Promise<void> {
    await this.set('youtubeLog', log);
  }

  static async addYouTubeVideoEntry(videoData: {
    videoId: string;
    title: string;
    channel: string;
    duration: number;
    watchTime: number;
    completionPercentage: number;
    timestamp: number;
    isShort: boolean;
  }): Promise<void> {
    const youtubeLog = await this.getYouTubeLog();
    const today = new Date().toISOString().split('T')[0];
    
    if (!youtubeLog[today]) {
      youtubeLog[today] = {};
    }
    
    const existingEntry = youtubeLog[today][videoData.videoId];
    
    if (existingEntry) {
      // Update existing entry
      existingEntry.totalWatchTime = videoData.watchTime;
      existingEntry.completionPercentage = videoData.completionPercentage;
      existingEntry.lastWatched = videoData.timestamp;
      
      // Update title/channel if they were unknown before
      if (existingEntry.title === 'Unknown Title' && videoData.title !== 'Unknown Title') {
        existingEntry.title = videoData.title;
      }
      if (existingEntry.channel === 'Unknown Channel' && videoData.channel !== 'Unknown Channel') {
        existingEntry.channel = videoData.channel;
      }
    } else {
      // Create new entry
      youtubeLog[today][videoData.videoId] = {
        videoId: videoData.videoId,
        title: videoData.title,
        channel: videoData.channel,
        duration: videoData.duration,
        sessions: [],
        totalWatchTime: videoData.watchTime,
        completionPercentage: videoData.completionPercentage,
        lastWatched: videoData.timestamp,
        isShort: videoData.isShort
      };
    }
    
    await this.setYouTubeLog(youtubeLog);
  }
}

export default StorageManager;
