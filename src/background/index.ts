import { StorageManager } from '../utils/storage';
import { getDomainFromUrl, generateId } from '../utils/helpers';
import type { FocusMode, TabInfo } from '../types';

class BackgroundService {
  private activeTab: TabInfo | null = null;
  private tabStartTime: number | null = null;
  private currentFocusMode: FocusMode | null = null;

  constructor() {
    this.init();
  }

  private async init() {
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

    console.log('Smart Focus Companion background service initialized');
  }

  private setupTabListeners() {
    chrome.tabs.onActivated.addListener(async (activeInfo) => {
      await this.handleTabChange(activeInfo.tabId);
    });

    chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
      if (changeInfo.status === 'complete' && tab.active) {
        await this.handleTabChange(tabId);
      }
    });

    chrome.windows.onFocusChanged.addListener(async (windowId) => {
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
    // Save current tab time if tracking
    await this.pauseTimeTracking();

    // Get new tab info
    const tab = await chrome.tabs.get(tabId);
    if (!tab.url || tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://')) {
      return;
    }

    const domain = getDomainFromUrl(tab.url);
    if (!domain) return;

    // Check if site is blocked by current focus mode
    if (this.currentFocusMode && this.shouldBlockSite(domain)) {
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
  }

  private async pauseTimeTracking() {
    if (this.activeTab && this.tabStartTime) {
      const duration = Math.floor((Date.now() - this.tabStartTime) / 1000);
      if (duration > 5) { // Only save if spent more than 5 seconds
        await StorageManager.addTimeEntry(this.activeTab.domain, duration);
      }
    }

    this.activeTab = null;
    this.tabStartTime = null;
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

  private async handleMessage(message: any, _sender: chrome.runtime.MessageSender, sendResponse: (response?: any) => void) {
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
        sendResponse({ success: true });
        break;
        
      case 'START_POMODORO':
        await this.startPomodoro();
        sendResponse({ success: true });
        break;
        
      case 'LOG_INTENTIONAL_ACCESS':
        // Log the intentional access
        const { url, reason, timestamp } = message.data || {};
        console.log('Intentional access logged:', { url, reason, timestamp });
        sendResponse({ success: true });
        break;
        
      case 'SAVE_FOR_LATER':
        // Save URL for later viewing
        const savedUrls = await StorageManager.getSavedUrls() || [];
        savedUrls.push(message.data);
        await StorageManager.setSavedUrls(savedUrls);
        sendResponse({ success: true });
        break;
        
      default:
        sendResponse({ error: 'Unknown message type' });
    }
  }

  private async allowSiteTemporarily(domain: string) {
    // Remove blocking rule temporarily
    const currentRules = await chrome.declarativeNetRequest.getDynamicRules();
    const ruleToRemove = currentRules.find(rule => 
      rule.condition.urlFilter?.includes(domain)
    );
    
    if (ruleToRemove) {
      await chrome.declarativeNetRequest.updateDynamicRules({
        removeRuleIds: [ruleToRemove.id]
      });
      
      // Set alarm to re-enable blocking after 5 minutes
      chrome.alarms.create(`reblock-${domain}`, { delayInMinutes: 5 });
    }
  }
}

// Initialize the background service
new BackgroundService();
