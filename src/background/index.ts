import { StorageManager } from '../utils/storage';
import { getDomainFromUrl, generateId } from '../utils/helpers';
import { logger } from '../utils/logger';
import type { FocusMode, TabInfo } from '../types';

class BackgroundService {
  private activeTab: TabInfo | null = null;
  private tabStartTime: number | null = null;
  private currentFocusMode: FocusMode | null = null;
  private temporarilyAllowedDomains: Map<string, number> = new Map(); // domain -> expiry timestamp
  private isTrackingPaused: boolean = false; // Prevent duplicate tracking

  constructor() {
    this.init();
  }

  private async init() {
    try {
      logger.info('BackgroundService', 'Initializing background service...');
      
      // Set up event listeners
      this.setupTabListeners();
      this.setupAlarmListeners();
      this.setupCommandListeners();
      this.setupIdleListener();
      this.setupMessageListener();

      // Initialize focus modes
      await this.loadFocusModes();
      
      // Set up periodic data saving
      this.createPeriodicAlarm();
      
      // Clean up expired temporary allows
      this.cleanupTemporaryAllows();

      logger.info('BackgroundService', 'Background service initialized successfully');
    } catch (error) {
      logger.error('BackgroundService', 'Failed to initialize background service', error);
    }
  }

  private setupTabListeners() {
    chrome.tabs.onActivated.addListener(async (activeInfo) => {
      logger.debug('TabListener', 'Tab activated', { tabId: activeInfo.tabId, windowId: activeInfo.windowId });
      await this.handleTabChange(activeInfo.tabId);
    });

    chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
      if (changeInfo.status === 'complete' && tab.active) {
        logger.debug('TabListener', 'Tab updated and complete', { tabId, url: tab.url });
        await this.handleTabChange(tabId);
      }
    });

    chrome.windows.onFocusChanged.addListener(async (windowId) => {
      logger.debug('WindowListener', 'Window focus changed', { windowId });
      if (windowId === chrome.windows.WINDOW_ID_NONE) {
        // Window lost focus
        await this.pauseTimeTracking();
      } else {
        // Window gained focus
        const tabs = await chrome.tabs.query({ active: true, windowId });
        if (tabs[0]) {
          await this.handleTabChange(tabs[0].id!);
        }
      }
    });
  }

  private setupAlarmListeners() {
    chrome.alarms.onAlarm.addListener((alarm) => {
      switch (alarm.name) {
        case 'save-data':
          this.saveTimeData();
          break;
        case 'pomodoro-end':
          this.handlePomodoroEnd();
          break;
        case 'focus-session-end':
          this.handleFocusSessionEnd();
          break;
        default:
          if (alarm.name.startsWith('schedule-focus-')) {
            this.handleScheduledFocus(alarm.name);
          }
          break;
      }
    });
  }

  private setupCommandListeners() {
    chrome.commands.onCommand.addListener(async (command) => {
      switch (command) {
        case 'toggle-focus':
          await this.toggleFocusMode();
          break;
        case 'start-pomodoro':
          await this.startPomodoro();
          break;
      }
    });
  }

  private setupIdleListener() {
    chrome.idle.onStateChanged.addListener(async (newState) => {
      if (newState === 'idle' || newState === 'locked') {
        await this.pauseTimeTracking();
      } else if (newState === 'active') {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tabs[0]) {
          await this.handleTabChange(tabs[0].id!);
        }
      }
    });
  }

  private setupMessageListener() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender, sendResponse);
      return true; // Keep message channel open for async response
    });
  }

  private async handleTabChange(tabId: number) {
    try {
      // Prevent duplicate tracking
      if (this.isTrackingPaused) {
        logger.warn('TimeTracking', 'Tracking is paused, skipping tab change');
        return;
      }

      // Save current tab time if tracking
      await this.pauseTimeTracking();

      // Get new tab info
      const tab = await chrome.tabs.get(tabId);
      if (!tab.url || tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://')) {
        logger.debug('TabChange', 'Ignoring system/extension tab', { url: tab.url });
        return;
      }

      const domain = getDomainFromUrl(tab.url);
      if (!domain) {
        logger.warn('TabChange', 'Could not extract domain from URL', { url: tab.url });
        return;
      }

      logger.info('TabChange', 'Processing tab change', { 
        tabId, 
        domain, 
        url: tab.url,
        title: tab.title 
      });

      // Check if site is temporarily allowed
      if (this.isTemporarilyAllowed(domain)) {
        logger.info('FocusMode', 'Site is temporarily allowed', { domain });
      } else if (this.currentFocusMode && this.shouldBlockSite(domain)) {
        // Check if site is blocked by current focus mode
        logger.info('FocusMode', 'Site is blocked, redirecting to prompt', { domain });
        await this.handleBlockedSite(tab, domain);
        return;
      }

      // Start tracking new tab
      this.activeTab = {
        id: tabId,
        url: tab.url,
        domain,
        title: tab.title || '',
        isActive: true,
      };
      this.tabStartTime = Date.now();
      
      logger.info('TimeTracking', 'Started tracking tab', { 
        domain, 
        startTime: new Date(this.tabStartTime).toISOString() 
      });
    } catch (error) {
      logger.error('TabChange', 'Error handling tab change', error);
    }
  }

  private async pauseTimeTracking() {
    try {
      if (this.isTrackingPaused) {
        logger.debug('TimeTracking', 'Already paused, skipping');
        return;
      }

      this.isTrackingPaused = true;

      if (this.activeTab && this.tabStartTime) {
        const duration = Math.floor((Date.now() - this.tabStartTime) / 1000);
        
        logger.info('TimeTracking', 'Pausing time tracking', {
          domain: this.activeTab.domain,
          duration,
          willSave: duration > 5
        });

        if (duration > 5 && duration < 86400) { // Only save if spent more than 5 seconds and less than 24 hours
          await StorageManager.addTimeEntry(this.activeTab.domain, duration);
          logger.info('TimeTracking', 'Time entry saved', { 
            domain: this.activeTab.domain, 
            duration 
          });
        }
      }

      this.activeTab = null;
      this.tabStartTime = null;
    } catch (error) {
      logger.error('TimeTracking', 'Error pausing time tracking', error);
    } finally {
      this.isTrackingPaused = false;
    }
  }

  private async saveTimeData() {
    await this.pauseTimeTracking();
    // Data is automatically saved in pauseTimeTracking
  }

  private shouldBlockSite(domain: string): boolean {
    if (!this.currentFocusMode) return false;

    const isInList = this.currentFocusMode.urls.some(url => 
      domain.includes(url) || url.includes(domain)
    );

    return this.currentFocusMode.type === 'blocklist' ? isInList : !isInList;
  }

  private async handleBlockedSite(tab: chrome.tabs.Tab, domain: string) {
    // Redirect to intentionality prompt
    const promptUrl = chrome.runtime.getURL('intentionality-prompt.html') + 
      `?url=${encodeURIComponent(tab.url!)}&domain=${encodeURIComponent(domain)}`;
    
    await chrome.tabs.update(tab.id!, { url: promptUrl });
  }

  private async loadFocusModes() {
    const focusModes = await StorageManager.getFocusModes();
    const activeFocusMode = focusModes.find(mode => mode.isActive);
    
    if (activeFocusMode) {
      this.currentFocusMode = activeFocusMode;
      await this.updateBlockingRules();
    }
  }

  private async updateBlockingRules() {
    if (!this.currentFocusMode) {
      await chrome.declarativeNetRequest.updateDynamicRules({
        removeRuleIds: await this.getAllRuleIds(),
        addRules: []
      });
      return;
    }

    const rules = this.currentFocusMode.urls.map((url, index) => ({
      id: index + 1,
      priority: 1,
      action: {
        type: 'redirect' as const,
        redirect: {
          url: chrome.runtime.getURL('intentionality-prompt.html') + 
            `?blocked=${encodeURIComponent(url)}`
        }
      },
      condition: {
        urlFilter: `*://*.${url}/*`,
        resourceTypes: ['main_frame' as const]
      }
    }));

    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: await this.getAllRuleIds(),
      addRules: rules
    });
  }

  private async getAllRuleIds(): Promise<number[]> {
    const rules = await chrome.declarativeNetRequest.getDynamicRules();
    return rules.map(rule => rule.id);
  }

  private async toggleFocusMode() {
    const focusModes = await StorageManager.getFocusModes();
    const currentActive = focusModes.find(mode => mode.isActive);
    
    if (currentActive) {
      // Disable current mode
      currentActive.isActive = false;
      this.currentFocusMode = null;
      await this.updateBlockingRules();
      
      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: 'Focus Mode Disabled',
        message: `${currentActive.name} has been turned off.`
      });
    } else {
      // Enable first available mode
      const firstMode = focusModes[0];
      if (firstMode) {
        firstMode.isActive = true;
        this.currentFocusMode = firstMode;
        await this.updateBlockingRules();
        
        chrome.notifications.create({
          type: 'basic',
          iconUrl: 'icons/icon48.png',
          title: 'Focus Mode Enabled',
          message: `${firstMode.name} is now active.`
        });
      }
    }
    
    await StorageManager.setFocusModes(focusModes);
  }

  private async startPomodoro() {
    try {
      logger.info('Pomodoro', 'Starting Pomodoro session...');
      
      const settings = await StorageManager.getSettings();
      const sessionId = generateId();
      
      // Create pomodoro session
      const sessions = await StorageManager.getPomodoroSessions();
      sessions.push({
        id: sessionId,
        type: 'focus',
        duration: settings.pomodoro.focusMinutes,
        startTime: new Date().toISOString(),
        completed: false
      });
      await StorageManager.setPomodoroSessions(sessions);

      // Set alarm for end of session
      chrome.alarms.create('pomodoro-end', { 
        delayInMinutes: settings.pomodoro.focusMinutes 
      });

      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: 'Pomodoro Started',
        message: `Focus session for ${settings.pomodoro.focusMinutes} minutes has begun!`
      });
      
      logger.info('Pomodoro', 'Pomodoro session started successfully', {
        sessionId,
        duration: settings.pomodoro.focusMinutes
      });
    } catch (error) {
      logger.error('Pomodoro', 'Failed to start Pomodoro', error);
      throw error; // Re-throw to handle in message handler
    }
  }

  private async handlePomodoroEnd() {
    const sessions = await StorageManager.getPomodoroSessions();
    const lastSession = sessions[sessions.length - 1];
    
    if (lastSession && !lastSession.completed) {
      lastSession.completed = true;
      lastSession.endTime = new Date().toISOString();
      await StorageManager.setPomodoroSessions(sessions);

      const settings = await StorageManager.getSettings();
      const isBreakTime = lastSession.type === 'focus';
      
      if (isBreakTime) {
        chrome.notifications.create({
          type: 'basic',
          iconUrl: 'icons/icon48.png',
          title: 'Pomodoro Complete!',
          message: `Great job! Time for a ${settings.pomodoro.breakMinutes} minute break.`
        });
      }
    }
  }

  private async handleFocusSessionEnd() {
    // Handle scheduled focus session end
    await this.toggleFocusMode();
  }

  private async handleScheduledFocus(alarmName: string) {
    const focusModeId = alarmName.replace('schedule-focus-', '');
    const focusModes = await StorageManager.getFocusModes();
    const mode = focusModes.find(m => m.id === focusModeId);
    
    if (mode && mode.schedule?.enabled) {
      mode.isActive = true;
      this.currentFocusMode = mode;
      await this.updateBlockingRules();
      await StorageManager.setFocusModes(focusModes);
      
      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: 'Scheduled Focus Mode',
        message: `${mode.name} has been automatically activated.`
      });
    }
  }

  private createPeriodicAlarm() {
    chrome.alarms.create('save-data', { periodInMinutes: 1 });
  }

  private async handleMessage(message: any, sender: chrome.runtime.MessageSender, sendResponse: (response?: any) => void) {
    logger.debug('MessageHandler', 'Received message', { type: message.type, sender: sender.tab?.url });
    
    try {
      switch (message.type) {
        case 'GET_CURRENT_TAB':
          sendResponse({ tab: this.activeTab });
          break;
          
        case 'SET_FOCUS_MODE':
          this.currentFocusMode = message.focusMode;
          await this.updateBlockingRules();
          sendResponse({ success: true });
          break;
          
        case 'ALLOW_SITE_TEMPORARILY':
          await this.allowSiteTemporarily(message.domain);
          sendResponse({ success: true, allowed: true });
          break;
          
        case 'START_POMODORO':
          await this.startPomodoro();
          sendResponse({ success: true });
          break;
          
        case 'LOG_INTENTIONAL_ACCESS':
          const { url, reason, timestamp } = message.data || {};
          logger.info('IntentionalAccess', 'User proceeded with intention', { url, reason, timestamp });
          sendResponse({ success: true });
          break;
          
        case 'SAVE_FOR_LATER':
          const savedUrls = await StorageManager.getSavedUrls() || [];
          savedUrls.push(message.data);
          await StorageManager.setSavedUrls(savedUrls);
          logger.info('SaveForLater', 'URL saved for later', message.data);
          sendResponse({ success: true });
          break;
          
        case 'TRACK_TIME':
          // Handle time tracking from content script
          if (message.data) {
            const { domain, timeSpent } = message.data;
            const duration = Math.floor(timeSpent / 1000); // Convert to seconds
            if (duration > 1) {
              await StorageManager.addTimeEntry(domain, duration);
              logger.debug('TimeTracking', 'Time tracked from content script', { domain, duration });
            }
          }
          sendResponse({ success: true });
          break;
          
        default:
          logger.warn('MessageHandler', 'Unknown message type', { type: message.type });
          sendResponse({ error: 'Unknown message type' });
      }
    } catch (error) {
      logger.error('MessageHandler', 'Error handling message', { type: message.type, error });
      sendResponse({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
  }

  private async allowSiteTemporarily(domain: string) {
    try {
      logger.info('TemporaryAllow', 'Allowing site temporarily', { domain });
      
      // Add to temporary allow list
      const expiryTime = Date.now() + (5 * 60 * 1000); // 5 minutes from now
      this.temporarilyAllowedDomains.set(domain, expiryTime);
      
      // Set alarm to clean up after 5 minutes
      chrome.alarms.create(`remove-temp-allow-${domain}`, { delayInMinutes: 5 });
      
      logger.info('TemporaryAllow', 'Site allowed temporarily until', { 
        domain, 
        expiryTime: new Date(expiryTime).toISOString() 
      });
    } catch (error) {
      logger.error('TemporaryAllow', 'Failed to allow site temporarily', error);
      throw error;
    }
  }

  private isTemporarilyAllowed(domain: string): boolean {
    const expiryTime = this.temporarilyAllowedDomains.get(domain);
    if (!expiryTime) return false;
    
    if (Date.now() > expiryTime) {
      // Expired, remove from list
      this.temporarilyAllowedDomains.delete(domain);
      return false;
    }
    
    return true;
  }

  private cleanupTemporaryAllows() {
    // Clean up expired temporary allows periodically
    setInterval(() => {
      const now = Date.now();
      for (const [domain, expiryTime] of this.temporarilyAllowedDomains.entries()) {
        if (now > expiryTime) {
          this.temporarilyAllowedDomains.delete(domain);
          logger.debug('TemporaryAllow', 'Cleaned up expired allow', { domain });
        }
      }
    }, 60000); // Check every minute
  }
}

// Initialize the background service
new BackgroundService();
