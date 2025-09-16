import React, { useState, useEffect } from 'react';
import Button from '../../components/Button';
import Toggle from '../../components/Toggle';
import { StorageManager } from '../../utils/storage';
import { formatDuration, getDomainFromUrl } from '../../utils/helpers';
import type { FocusMode } from '../../types';
// import type { PomodoroSession } from '../../types';

const Popup: React.FC = () => {
  const [focusModes, setFocusModes] = useState<FocusMode[]>([]);
  // const [settings, setSettings] = useState<Settings | null>(null);
  const [todayTime, setTodayTime] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(true);
  // const [currentPomodoro, setCurrentPomodoro] = useState<PomodoroSession | null>(null);
  // const [pomodoroTimeLeft, setPomodoroTimeLeft] = useState<number>(0);
  const [currentDomain, setCurrentDomain] = useState<string>('');
  const [currentCategory, setCurrentCategory] = useState<string>('Uncategorized');
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  // const [pomodoroStarting, setPomodoroStarting] = useState(false);

  const categories = [
    'Work',
    'Education',
    'Entertainment',
    'Social Media',
    'News',
    'Shopping',
    'Productivity',
    'Other'
  ];

  useEffect(() => {
    loadData();
    getCurrentTabInfo();
    
    // Set up real-time updates
    const intervalId = setInterval(() => {
      loadData(); // Reload data every second for real-time updates
      // checkPomodoroStatus();
    }, 1000);

    return () => clearInterval(intervalId);
  }, []);

  const getCurrentTabInfo = async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab?.url) {
        const domain = getDomainFromUrl(tab.url);
        if (domain && !domain.startsWith('chrome')) {
          setCurrentDomain(domain);
          
          // Get current site category
          chrome.runtime.sendMessage({
            type: 'GET_CURRENT_SITE_CATEGORY',
            domain: domain
          }, (response) => {
            if (response?.category) {
              setCurrentCategory(response.category);
            }
          });
        }
      }
    } catch (error) {
      console.error('Error getting current tab info:', error);
    }
  };

  const loadData = async () => {
    try {
      const [modes, siteLog] = await Promise.all([
        StorageManager.getFocusModes(),
        // StorageManager.getSettings(),
        StorageManager.getSiteLog(),
        // StorageManager.getPomodoroSessions()
      ]);

      setFocusModes(modes);
      // setSettings(appSettings);

      const today = new Date().toISOString().split('T')[0];
      setTodayTime(siteLog[today] || {});
      
      // Check for active Pomodoro session
      // const activeSession = sessions.find(s => !s.completed);
      // setCurrentPomodoro(activeSession || null);
    } catch (error) {
      console.error('Error loading popup data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // const checkPomodoroStatus = async () => {
  //   if (currentPomodoro && !currentPomodoro.completed) {
  //     const startTime = new Date(currentPomodoro.startTime).getTime();
  //     const elapsed = Date.now() - startTime;
  //     const totalDuration = currentPomodoro.duration * 60 * 1000; // Convert minutes to milliseconds
  //     const remaining = Math.max(0, totalDuration - elapsed);
      
  //     setPomodoroTimeLeft(Math.floor(remaining / 1000)); // Convert to seconds
      
  //     // Check if Pomodoro has ended
  //     if (remaining === 0) {
  //       setCurrentPomodoro(null);
  //       setPomodoroTimeLeft(0);
  //     }
  //   }
  // };


  // const formatPomodoroTime = (seconds: number): string => {
  //   const minutes = Math.floor(seconds / 60);
  //   const secs = seconds % 60;
  //   return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  // };


  const toggleFocusMode = async (modeId: string) => {
    const updatedModes = focusModes.map(mode => ({
      ...mode,
      isActive: mode.id === modeId ? !mode.isActive : false
    }));

    await StorageManager.setFocusModes(updatedModes);
    setFocusModes(updatedModes);

    // Notify background script
    chrome.runtime.sendMessage({
      type: 'SET_FOCUS_MODE',
      focusMode: activeFocusMode || null
    });
  };

  // const startPomodoro = async () => {
  //   if (pomodoroStarting) return; // Prevent double clicks
    
  //   setPomodoroStarting(true);
    
  //   try {
  //     // Send message and wait for response
  //     const response = await new Promise<any>((resolve) => {
  //       chrome.runtime.sendMessage({ type: 'START_POMODORO' }, (response) => {
  //         resolve(response);
  //       });
  //     });

  //     if (response?.success) {
  //       console.log('Pomodoro started successfully');
  //       // Reload data to show the new session
  //       await loadData();
  //       // Keep popup open to show the timer
  //     } else {
  //       console.error('Failed to start Pomodoro:', response?.error);
  //       alert('Failed to start Pomodoro. Please try again.');
  //     }
  //   } catch (error) {
  //     console.error('Error starting Pomodoro:', error);
  //     alert('Error starting Pomodoro. Please try again.');
  //   } finally {
  //     setPomodoroStarting(false);
  //   }
  // };

  const handleCategoryChange = async (category: string) => {
    if (!currentDomain || currentDomain.startsWith('chrome')) return;
    
    chrome.runtime.sendMessage({
      type: 'SET_SITE_CATEGORY',
      domain: currentDomain,
      category: category
    }, (response) => {
      if (response?.success) {
        setCurrentCategory(category);
        setShowCategoryModal(false);
        setNewCategory('');
      }
    });
  };

  const openOptions = () => {
    chrome.runtime.openOptionsPage();
  };

  const openDashboard = () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html') });
  };

  const getTotalTimeToday = () => {
    return Object.values(todayTime).reduce((sum, time) => sum + time, 0);
  };

  const getTopSitesToday = () => {
    return Object.entries(todayTime)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3);
  };

  if (isLoading) {
    return (
      <div className="w-80 p-4 bg-white">
        <div className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
        </div>
      </div>
    );
  }

  const activeFocusMode = focusModes.find(mode => mode.isActive);
  const totalTime = getTotalTimeToday();
  const topSites = getTopSitesToday();

  return (
    <div className="w-80 bg-white shadow-lg">
      {/* Header */}
      <div className="bg-gradient-to-r from-primary-600 to-primary-700 text-white p-4">
        <h1 className="text-lg font-semibold">Smart Focus</h1>
        <p className="text-sm opacity-90">
          {totalTime > 0 ? formatDuration(totalTime) : 'No activity'} today
        </p>
      </div>

      {/* Current Site Category */}
      {currentDomain && !currentDomain.startsWith('chrome') && (
        <div className="p-3 bg-gray-50 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div className="flex-1 min-w-0 mr-2">
              <p className="text-xs text-gray-500">Current Site</p>
              <p className="text-sm font-medium text-gray-900 truncate" title={currentDomain}>
                {currentDomain.length > 20 ? currentDomain.substring(0, 20) + '...' : currentDomain}
              </p>
            </div>
            <button
              onClick={() => setShowCategoryModal(!showCategoryModal)}
              className="ml-2 px-3 py-1 text-xs bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
            >
              {currentCategory} ▼
            </button>
          </div>
          {showCategoryModal && (
            <div className="mt-2 p-2 bg-white border border-gray-200 rounded-md shadow-lg">
              <p className="text-xs font-medium text-gray-700 mb-2">Select Category:</p>
              <div className="space-y-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => handleCategoryChange(cat)}
                    className={`w-full text-left px-2 py-1 text-sm rounded hover:bg-gray-100 ${
                      currentCategory === cat ? 'bg-primary-100 text-primary-700' : 'text-gray-700'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
                <div className="pt-1 border-t border-gray-200">
                  <input
                    type="text"
                    placeholder="Custom category..."
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newCategory.trim()) {
                        handleCategoryChange(newCategory.trim());
                      }
                    }}
                    className="w-full px-2 py-1 text-sm border border-gray-300 rounded"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}


      {/* Pomodoro Timer Display - Commented Out
      {currentPomodoro && pomodoroTimeLeft > 0 && (
        <div className="bg-orange-50 border-b border-orange-200 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="text-2xl">🍅</span>
              <div>
                <p className="text-sm font-medium text-orange-900">
                  Pomodoro in Progress
                </p>
                <p className="text-xs text-orange-700">
                  {currentPomodoro.type === 'focus' ? 'Focus Session' : 'Break Time'}
                </p>
              </div>
            </div>
            <div className="text-2xl font-mono font-bold text-orange-900">
              {formatPomodoroTime(pomodoroTimeLeft)}
            </div>
          </div>
        </div>
      )} */}

      {/* Focus Mode Status */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-medium text-gray-900">Focus Mode</h2>
          {activeFocusMode && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
              Active
            </span>
          )}
        </div>
        
        {focusModes.length === 0 ? (
          <p className="text-sm text-gray-500 mb-3">No focus modes configured</p>
        ) : (
          <div className="space-y-2">
            {focusModes.slice(0, 2).map(mode => (
              <div key={mode.id} className="flex items-center justify-between">
                <span className="text-sm text-gray-700">{mode.name}</span>
                <Toggle
                  checked={mode.isActive}
                  onChange={() => toggleFocusMode(mode.id)}
                />
              </div>
            ))}
          </div>
        )}
        
        {focusModes.length > 2 && (
          <p className="text-xs text-gray-500 mt-2">
            +{focusModes.length - 2} more modes
          </p>
        )}
      </div>

      {/* Quick Actions */}
      <div className="p-4 border-b border-gray-200">
        <h3 className="text-sm font-medium text-gray-900 mb-3">Quick Actions</h3>
        <div className="grid grid-cols-1 gap-2">
          {/* <Button
            variant="primary"
            size="sm"
            onClick={startPomodoro}
            className="text-xs"
            disabled={currentPomodoro !== null || pomodoroStarting}
          >
            {pomodoroStarting ? '⏳ Starting...' : currentPomodoro ? '⏸ Active' : '🍅 Pomodoro'}
          </Button> */}
          <Button
            variant="secondary"
            size="sm"
            onClick={openDashboard}
            className="text-xs"
          >
            📊 Dashboard
          </Button>
        </div>
      </div>

      {/* Today's Activity */}
      <div className="p-4">
        <h3 className="text-sm font-medium text-gray-900 mb-3">Today's Top Sites</h3>
        {topSites.length === 0 ? (
          <p className="text-sm text-gray-500">No activity yet today</p>
        ) : (
          <div className="space-y-2">
            {topSites.map(([domain, time], index) => (
              <div key={domain} className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="text-xs text-gray-400">#{index + 1}</span>
                  <span className="text-sm text-gray-700 truncate max-w-32">
                    {domain}
                  </span>
                </div>
                <span className="text-sm font-medium text-gray-900">
                  {formatDuration(time)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="bg-gray-50 px-4 py-3">
        <div className="flex items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            onClick={openOptions}
            className="text-xs"
          >
            ⚙️ Settings
          </Button>
          <p className="text-xs text-gray-400">
            © 2025 • by Kapil B.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Popup;
