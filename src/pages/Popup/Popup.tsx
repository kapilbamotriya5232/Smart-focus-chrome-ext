import React, { useState, useEffect } from 'react';
import Button from '../../components/Button';
import Toggle from '../../components/Toggle';
import { StorageManager } from '../../utils/storage';
import { formatDuration } from '../../utils/helpers';
import type { FocusMode, Settings } from '../../types';

const Popup: React.FC = () => {
  const [focusModes, setFocusModes] = useState<FocusMode[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [todayTime, setTodayTime] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [modes, appSettings, siteLog] = await Promise.all([
        StorageManager.getFocusModes(),
        StorageManager.getSettings(),
        StorageManager.getSiteLog()
      ]);

      setFocusModes(modes);
      setSettings(appSettings);

      const today = new Date().toISOString().split('T')[0];
      setTodayTime(siteLog[today] || {});
    } catch (error) {
      console.error('Error loading popup data:', error);
    } finally {
      setIsLoading(false);
    }
  };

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
      focusMode: updatedModes.find(m => m.isActive) || null
    });
  };

  const startPomodoro = async () => {
    chrome.runtime.sendMessage({ type: 'START_POMODORO' });
    window.close();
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
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={startPomodoro}
            className="text-xs"
          >
            🍅 Start Pomodoro
          </Button>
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
      <div className="bg-gray-50 px-4 py-3 flex justify-between items-center">
        <Button
          variant="ghost"
          size="sm"
          onClick={openOptions}
          className="text-xs"
        >
          ⚙️ Settings
        </Button>
        <div className="text-xs text-gray-500">
          {settings?.productivityTarget && (
            <>Goal: {settings.productivityTarget}h</>
          )}
        </div>
      </div>
    </div>
  );
};

export default Popup;