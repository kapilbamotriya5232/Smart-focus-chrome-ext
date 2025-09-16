export interface Settings {
  pomodoro: {
    focusMinutes: number;
    breakMinutes: number;
    longBreakMinutes: number;
    longBreakInterval: number;
  };
  notifications: {
    soundEnabled: boolean;
    desktopEnabled: boolean;
  };
  theme: 'light' | 'dark' | 'auto';
  productivityTarget: number; // hours per day
}

export interface FocusMode {
  id: string;
  name: string;
  type: 'allowlist' | 'blocklist';
  urls: string[];
  isActive: boolean;
  schedule?: {
    enabled: boolean;
    startTime: string; // HH:MM format
    endTime: string;
    days: number[]; // 0-6 for Sunday-Saturday
  };
}

export interface SiteLog {
  [date: string]: {
    [domain: string]: number; // seconds spent
  };
}

export interface ViewLaterItem {
  id: string;
  url: string;
  title: string;
  savedAt: string; // ISO string
  tags?: string[];
}

export interface PomodoroSession {
  id: string;
  type: 'focus' | 'break' | 'longBreak';
  duration: number; // minutes
  startTime: string;
  endTime?: string;
  completed: boolean;
}

export interface ProductivityScore {
  date: string;
  score: number; // 0-100
  focusTime: number; // seconds
  distractedTime: number; // seconds
  categories: {
    [category: string]: number; // seconds
  };
}

export interface SiteCategory {
  id: string;
  name: string;
  color: string;
  domains: string[];
  isProductive: boolean;
}

export interface AppState {
  settings: Settings;
  focusModes: FocusMode[];
  siteLog: SiteLog;
  viewLaterList: ViewLaterItem[];
  pomodoroSessions: PomodoroSession[];
  siteCategories: SiteCategory[];
  currentSession?: {
    focusModeId?: string;
    pomodoroId?: string;
    startTime: string;
  };
}

export interface TabInfo {
  id: number;
  url: string;
  domain: string;
  title: string;
  isActive: boolean;
  startTime?: number;
}

export interface TimeEntry {
  domain: string;
  duration: number; // seconds
  timestamp: number;
  category?: string;
}

export interface YouTubeVideoSession {
  startTime: number;
  endTime: number;
  watchedSeconds: number;
}

export interface YouTubeVideoEntry {
  videoId: string;
  title: string;
  channel: string;
  duration: number; // total video duration in seconds
  sessions: YouTubeVideoSession[];
  totalWatchTime: number; // cumulative watch time in seconds
  completionPercentage: number;
  lastWatched: number; // timestamp
  isShort: boolean;
}

export interface YouTubeVideoLog {
  [date: string]: {
    [videoId: string]: YouTubeVideoEntry;
  };
}