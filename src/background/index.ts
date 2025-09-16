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
  private redirectedTabs: Set<number> = new Set(); // Track tabs that were redirected to prevent loops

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
        
        // Clear the redirected flag when navigating to intentionality prompt
        if (tab.url?.includes('intentionality-prompt.html')) {
          this.redirectedTabs.delete(tabId);
        }
        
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

    // Clean up redirected tabs when they're closed
    chrome.tabs.onRemoved.addListener((tabId) => {
      this.redirectedTabs.delete(tabId);
    });
  }

  private setupAlarmListeners() {
    chrome.alarms.onAlarm.addListener((alarm) => {
      switch (alarm.name) {
        case 'save-data':
          this.saveTimeData();
          break;
        // case 'pomodoro-end':
        //   this.handlePomodoroEnd();
        //   break;
        case 'focus-session-end':
          this.handleFocusSessionEnd();
          break;
        default:
          if (alarm.name.startsWith('schedule-focus-')) {
            this.handleScheduledFocus(alarm.name);
          } else if (alarm.name.startsWith('remove-temp-allow-')) {
            const domain = alarm.name.replace('remove-temp-allow-', '');
            this.removeTempAllow(domain);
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
        // case 'start-pomodoro':
        //   await this.startPomodoro();
        //   break;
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
        // Clear the redirected flag since it's allowed now
        this.redirectedTabs.delete(tabId);
      } else if (this.currentFocusMode && this.shouldBlockSite(domain)) {
        // Check if we already redirected this tab to prevent loops
        if (this.redirectedTabs.has(tabId)) {
          logger.warn('FocusMode', 'Preventing redirect loop for tab', { tabId, domain });
          return;
        }
        
        logger.info('FocusMode', 'Site is blocked, redirecting to prompt', { domain });
        this.redirectedTabs.add(tabId);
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
    // Store the original URL in session storage to preserve it completely
    await chrome.storage.session.set({ [`blocked_url_${tab.id}`]: tab.url });
    
    // Redirect to intentionality prompt with simplified parameters
    const promptUrl = chrome.runtime.getURL('intentionality-prompt.html') + 
      `?tabId=${tab.id}&domain=${encodeURIComponent(domain)}`;
    
    await chrome.tabs.update(tab.id!, { url: promptUrl });
  }

  private async loadFocusModes() {
    const focusModes = await StorageManager.getFocusModes();
    const activeFocusMode = focusModes.find(mode => mode.isActive);
    
    if (activeFocusMode) {
      this.currentFocusMode = activeFocusMode;
      // Disable declarative rules - we'll use manual checking only
      await this.clearAllBlockingRules();
    }
  }

  private async clearAllBlockingRules() {
    // Clear all declarative net request rules to prevent conflicts
    const rules = await chrome.declarativeNetRequest.getDynamicRules();
    const ruleIds = rules.map(rule => rule.id);
    
    if (ruleIds.length > 0) {
      await chrome.declarativeNetRequest.updateDynamicRules({
        removeRuleIds: ruleIds,
        addRules: []
      });
      logger.info('BlockingRules', 'Cleared all declarative rules', { count: ruleIds.length });
    }
  }

  private async toggleFocusMode() {
    const focusModes = await StorageManager.getFocusModes();
    const currentActive = focusModes.find(mode => mode.isActive);
    
    if (currentActive) {
      // Disable current mode
      currentActive.isActive = false;
      this.currentFocusMode = null;
      await this.clearAllBlockingRules();
      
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
        await this.clearAllBlockingRules(); // Keep rules cleared, use manual checking
        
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

  // private async startPomodoro() {
  //   try {
  //     logger.info('Pomodoro', 'Starting Pomodoro session...');
      
  //     const settings = await StorageManager.getSettings();
  //     const sessionId = generateId();
      
  //     // Create pomodoro session
  //     const sessions = await StorageManager.getPomodoroSessions();
  //     sessions.push({
  //       id: sessionId,
  //       type: 'focus',
  //       duration: settings.pomodoro.focusMinutes,
  //       startTime: new Date().toISOString(),
  //       completed: false
  //     });
  //     await StorageManager.setPomodoroSessions(sessions);

  //     // Set alarm for end of session
  //     chrome.alarms.create('pomodoro-end', { 
  //       delayInMinutes: settings.pomodoro.focusMinutes 
  //     });

  //     chrome.notifications.create({
  //       type: 'basic',
  //       iconUrl: 'icons/icon48.png',
  //       title: 'Pomodoro Started',
  //       message: `Focus session for ${settings.pomodoro.focusMinutes} minutes has begun!`
  //     });
      
  //     logger.info('Pomodoro', 'Pomodoro session started successfully', {
  //       sessionId,
  //       duration: settings.pomodoro.focusMinutes
  //     });
      
  //     return { success: true, sessionId };
  //   } catch (error) {
  //     logger.error('Pomodoro', 'Failed to start Pomodoro', error);
  //     throw error;
  //   }
  // }

  // private async handlePomodoroEnd() {
  //   const sessions = await StorageManager.getPomodoroSessions();
  //   const lastSession = sessions[sessions.length - 1];
    
  //   if (lastSession && !lastSession.completed) {
  //     lastSession.completed = true;
  //     lastSession.endTime = new Date().toISOString();
  //     await StorageManager.setPomodoroSessions(sessions);

  //     const settings = await StorageManager.getSettings();
  //     const isBreakTime = lastSession.type === 'focus';
      
  //     if (isBreakTime) {
  //       chrome.notifications.create({
  //         type: 'basic',
  //         iconUrl: 'icons/icon48.png',
  //         title: 'Pomodoro Complete!',
  //         message: `Great job! Time for a ${settings.pomodoro.breakMinutes} minute break.`
  //       });
  //     }
  //   }
  // }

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
      await this.clearAllBlockingRules();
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

        case 'GET_CURRENT_SITE_CATEGORY':
          const domain = message.domain;
          const categories = await StorageManager.getSiteCategories();
          const category = categories.find(cat => 
            cat.domains.some(d => domain.includes(d) || d.includes(domain))
          );
          sendResponse({ category: category?.name || 'Uncategorized' });
          break;

        case 'SET_SITE_CATEGORY':
          await this.setSiteCategory(message.domain, message.category);
          sendResponse({ success: true });
          break;
          
        case 'SET_FOCUS_MODE':
          this.currentFocusMode = message.focusMode;
          await this.clearAllBlockingRules();
          sendResponse({ success: true });
          break;
          
        case 'ALLOW_SITE_TEMPORARILY':
          const minutes = message.minutes || 5;
          await this.allowSiteTemporarily(message.domain, message.tabId, minutes);
          sendResponse({ success: true, allowed: true });
          break;
          
        // case 'START_POMODORO':
        //   const result = await this.startPomodoro();
        //   sendResponse(result);
        //   break;
          
        case 'LOG_INTENTIONAL_ACCESS':
          const { url, reason, timestamp } = message.data || {};
          logger.info('IntentionalAccess', 'User proceeded with intention', { url, reason, timestamp });
          
          // If it's a break, allow temporarily
          if (reason && reason.toLowerCase().includes('break')) {
            const domain = getDomainFromUrl(url);
            if (domain) {
              await this.allowSiteTemporarily(domain, message.tabId, 5);
            }
          }
          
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
          
        case 'YOUTUBE_VIDEO_EVENT':
          // Handle YouTube video tracking
          if (message.data) {
            await StorageManager.addYouTubeVideoEntry(message.data);
            logger.debug('YouTubeTracking', 'YouTube video data received', { 
              videoId: message.data.videoId,
              watchTime: message.data.watchTime 
            });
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

  private async setSiteCategory(domain: string, categoryName: string) {
    const categories = await StorageManager.getSiteCategories();
    
    // Remove domain from all categories
    categories.forEach(cat => {
      cat.domains = cat.domains.filter(d => !d.includes(domain) && !domain.includes(d));
    });
    
    // Add to new category
    const targetCategory = categories.find(cat => cat.name === categoryName);
    if (targetCategory) {
      targetCategory.domains.push(domain);
    } else {
      // Create new category if it doesn't exist
      categories.push({
        id: generateId(),
        name: categoryName,
        domains: [domain],
        color: '#' + Math.floor(Math.random()*16777215).toString(16), // Random color
        isProductive: categoryName.toLowerCase().includes('work') || categoryName.toLowerCase().includes('productive')
      });
    }
    
    await StorageManager.setSiteCategories(categories);
    logger.info('SiteCategory', 'Updated site category', { domain, category: categoryName });
  }

  private async allowSiteTemporarily(domain: string, tabId: number | undefined, minutes: number = 5) {
    try {
      logger.info('TemporaryAllow', 'Allowing site temporarily', { domain, minutes });
      
      // Clear the redirected flag for this tab
      if (tabId) {
        this.redirectedTabs.delete(tabId);
      }
      
      // Add to temporary allow list
      const expiryTime = Date.now() + (minutes * 60 * 1000);
      this.temporarilyAllowedDomains.set(domain, expiryTime);
      
      // Set alarm to clean up after specified minutes
      chrome.alarms.create(`remove-temp-allow-${domain}`, { delayInMinutes: minutes });
      
      logger.info('TemporaryAllow', 'Site allowed temporarily until', { 
        domain, 
        minutes,
        expiryTime: new Date(expiryTime).toISOString() 
      });
    } catch (error) {
      logger.error('TemporaryAllow', 'Failed to allow site temporarily', error);
      throw error;
    }
  }

  private removeTempAllow(domain: string) {
    this.temporarilyAllowedDomains.delete(domain);
    logger.info('TemporaryAllow', 'Removed temporary allow', { domain });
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
