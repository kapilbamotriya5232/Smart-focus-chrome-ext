import React, { useState, useEffect } from 'react';
import Button from '../../components/Button';
import Input from '../../components/Input';
import Toggle from '../../components/Toggle';
import Modal from '../../components/Modal';
import { StorageManager } from '../../utils/storage';
import { generateId } from '../../utils/helpers';
import type { Settings, FocusMode, SiteCategory } from '../../types';

const Options: React.FC = () => {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [focusModes, setFocusModes] = useState<FocusMode[]>([]);
  const [siteCategories, setSiteCategories] = useState<SiteCategory[]>([]);
  const [activeTab, setActiveTab] = useState<'general' | 'focus' | 'categories'>('general');
  const [showModeModal, setShowModeModal] = useState(false);
  const [editingMode, setEditingMode] = useState<FocusMode | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [appSettings, modes, categories] = await Promise.all([
        StorageManager.getSettings(),
        StorageManager.getFocusModes(),
        StorageManager.getSiteCategories()
      ]);

      setSettings(appSettings);
      setFocusModes(modes);
      setSiteCategories(categories);
    } catch (error) {
      console.error('Error loading options data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSettingsChange = async (key: keyof Settings, value: any) => {
    if (!settings) return;
    
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
    await StorageManager.setSettings({ [key]: value });
  };

  const handleNestedSettingsChange = async (
    parentKey: keyof Settings,
    childKey: string,
    value: any
  ) => {
    if (!settings) return;
    
    const newSettings = {
      ...settings,
      [parentKey]: {
        ...(settings[parentKey] as any),
        [childKey]: value
      }
    };
    setSettings(newSettings);
    await StorageManager.setSettings({ [parentKey]: newSettings[parentKey] });
  };

  const saveFocusMode = async (mode: Partial<FocusMode>) => {
    let updatedModes;
    
    if (editingMode) {
      updatedModes = focusModes.map(m => 
        m.id === editingMode.id ? { ...editingMode, ...mode } : m
      );
    } else {
      const newMode: FocusMode = {
        id: generateId(),
        name: mode.name || 'New Focus Mode',
        type: mode.type || 'blocklist',
        urls: mode.urls || [],
        isActive: false,
        ...mode
      };
      updatedModes = [...focusModes, newMode];
    }
    
    setFocusModes(updatedModes);
    await StorageManager.setFocusModes(updatedModes);
    setShowModeModal(false);
    setEditingMode(null);
  };

  const deleteFocusMode = async (modeId: string) => {
    const updatedModes = focusModes.filter(m => m.id !== modeId);
    setFocusModes(updatedModes);
    await StorageManager.setFocusModes(updatedModes);
  };

  const openModeModal = (mode?: FocusMode) => {
    setEditingMode(mode || null);
    setShowModeModal(true);
  };

  if (isLoading || !settings) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="py-6">
            <h1 className="text-3xl font-bold text-gray-900">Settings</h1>
            <p className="mt-2 text-sm text-gray-600">
              Configure your Smart Focus Companion extension
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex space-x-8">
          {/* Sidebar Navigation */}
          <div className="w-64">
            <nav className="space-y-1">
              {[
                { key: 'general', label: 'General', icon: '⚙️' },
                { key: 'focus', label: 'Focus Modes', icon: '🎯' },
                { key: 'categories', label: 'Site Categories', icon: '📊' }
              ].map(({ key, label, icon }) => (
                <button
                  key={key}
                  onClick={() => setActiveTab(key as any)}
                  className={`w-full flex items-center px-3 py-2 text-left text-sm font-medium rounded-md ${
                    activeTab === key
                      ? 'bg-primary-100 text-primary-700'
                      : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }`}
                >
                  <span className="mr-3">{icon}</span>
                  {label}
                </button>
              ))}
            </nav>
          </div>

          {/* Main Content */}
          <div className="flex-1 bg-white rounded-lg shadow p-6">
            {activeTab === 'general' && (
              <div className="space-y-6">
                <h2 className="text-lg font-medium text-gray-900">General Settings</h2>
                
                {/* Pomodoro Settings */}
                <div>
                  <h3 className="text-md font-medium text-gray-700 mb-4">Pomodoro Timer</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <Input
                      label="Focus Duration (minutes)"
                      type="number"
                      min="1"
                      max="120"
                      value={settings.pomodoro.focusMinutes}
                      onChange={(e) => handleNestedSettingsChange('pomodoro', 'focusMinutes', parseInt(e.target.value))}
                    />
                    <Input
                      label="Break Duration (minutes)"
                      type="number"
                      min="1"
                      max="30"
                      value={settings.pomodoro.breakMinutes}
                      onChange={(e) => handleNestedSettingsChange('pomodoro', 'breakMinutes', parseInt(e.target.value))}
                    />
                    <Input
                      label="Long Break Duration (minutes)"
                      type="number"
                      min="1"
                      max="60"
                      value={settings.pomodoro.longBreakMinutes}
                      onChange={(e) => handleNestedSettingsChange('pomodoro', 'longBreakMinutes', parseInt(e.target.value))}
                    />
                    <Input
                      label="Long Break Interval"
                      type="number"
                      min="1"
                      max="10"
                      value={settings.pomodoro.longBreakInterval}
                      onChange={(e) => handleNestedSettingsChange('pomodoro', 'longBreakInterval', parseInt(e.target.value))}
                    />
                  </div>
                </div>

                {/* Notification Settings */}
                <div>
                  <h3 className="text-md font-medium text-gray-700 mb-4">Notifications</h3>
                  <div className="space-y-3">
                    <Toggle
                      label="Sound notifications"
                      checked={settings.notifications.soundEnabled}
                      onChange={(checked) => handleNestedSettingsChange('notifications', 'soundEnabled', checked)}
                    />
                    <Toggle
                      label="Desktop notifications"
                      checked={settings.notifications.desktopEnabled}
                      onChange={(checked) => handleNestedSettingsChange('notifications', 'desktopEnabled', checked)}
                    />
                  </div>
                </div>

                {/* Productivity Settings */}
                <div>
                  <h3 className="text-md font-medium text-gray-700 mb-4">Productivity</h3>
                  <Input
                    label="Daily Productivity Target (hours)"
                    type="number"
                    min="1"
                    max="16"
                    value={settings.productivityTarget}
                    onChange={(e) => handleSettingsChange('productivityTarget', parseInt(e.target.value))}
                    helperText="Set your daily focus time goal"
                  />
                </div>
              </div>
            )}

            {activeTab === 'focus' && (
              <div className="space-y-6">
                <div className="flex justify-between items-center">
                  <h2 className="text-lg font-medium text-gray-900">Focus Modes</h2>
                  <Button onClick={() => openModeModal()}>
                    Add Focus Mode
                  </Button>
                </div>

                {focusModes.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-gray-500 mb-4">No focus modes configured</p>
                    <Button onClick={() => openModeModal()}>
                      Create your first focus mode
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {focusModes.map(mode => (
                      <div key={mode.id} className="border border-gray-200 rounded-lg p-4">
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <h3 className="font-medium text-gray-900">{mode.name}</h3>
                            <p className="text-sm text-gray-500 capitalize">
                              {mode.type} • {mode.urls.length} sites
                            </p>
                            <div className="mt-2 flex flex-wrap gap-1">
                              {mode.urls.slice(0, 3).map(url => (
                                <span
                                  key={url}
                                  className="inline-flex items-center px-2 py-1 text-xs font-medium bg-gray-100 text-gray-800 rounded"
                                >
                                  {url}
                                </span>
                              ))}
                              {mode.urls.length > 3 && (
                                <span className="text-xs text-gray-500">
                                  +{mode.urls.length - 3} more
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center space-x-2 ml-4">
                            {mode.isActive && (
                              <span className="inline-flex items-center px-2 py-1 text-xs font-medium bg-green-100 text-green-800 rounded-full">
                                Active
                              </span>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openModeModal(mode)}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => deleteFocusMode(mode.id)}
                            >
                              Delete
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'categories' && (
              <div className="space-y-6">
                <h2 className="text-lg font-medium text-gray-900">Site Categories</h2>
                <p className="text-sm text-gray-600">
                  Categorize websites to track your productivity patterns
                </p>

                <div className="space-y-4">
                  {siteCategories.map(category => (
                    <div key={category.id} className="border border-gray-200 rounded-lg p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div
                            className="w-4 h-4 rounded"
                            style={{ backgroundColor: category.color }}
                          />
                          <div>
                            <h3 className="font-medium text-gray-900">{category.name}</h3>
                            <p className="text-sm text-gray-500">
                              {category.domains.length} domains • 
                              {category.isProductive ? ' Productive' : ' Non-productive'}
                            </p>
                          </div>
                        </div>
                        <Button variant="ghost" size="sm">
                          Edit
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Focus Mode Modal */}
      <FocusModeModal
        isOpen={showModeModal}
        onClose={() => {
          setShowModeModal(false);
          setEditingMode(null);
        }}
        onSave={saveFocusMode}
        mode={editingMode}
      />
    </div>
  );
};

// Focus Mode Modal Component
interface FocusModeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (mode: Partial<FocusMode>) => void;
  mode: FocusMode | null;
}

const FocusModeModal: React.FC<FocusModeModalProps> = ({
  isOpen,
  onClose,
  onSave,
  mode
}) => {
  const [formData, setFormData] = useState({
    name: '',
    type: 'blocklist' as 'blocklist' | 'allowlist',
    urls: [] as string[],
    urlInput: ''
  });

  useEffect(() => {
    if (mode) {
      setFormData({
        name: mode.name,
        type: mode.type,
        urls: [...mode.urls],
        urlInput: ''
      });
    } else {
      setFormData({
        name: '',
        type: 'blocklist',
        urls: [],
        urlInput: ''
      });
    }
  }, [mode, isOpen]);

  const addUrl = () => {
    if (formData.urlInput.trim() && !formData.urls.includes(formData.urlInput.trim())) {
      setFormData(prev => ({
        ...prev,
        urls: [...prev.urls, prev.urlInput.trim()],
        urlInput: ''
      }));
    }
  };

  const removeUrl = (url: string) => {
    setFormData(prev => ({
      ...prev,
      urls: prev.urls.filter(u => u !== url)
    }));
  };

  const handleSave = () => {
    if (formData.name.trim()) {
      onSave({
        name: formData.name.trim(),
        type: formData.type,
        urls: formData.urls
      });
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={mode ? 'Edit Focus Mode' : 'Create Focus Mode'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={!formData.name.trim()}>
            {mode ? 'Update' : 'Create'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Input
          label="Focus Mode Name"
          value={formData.name}
          onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
          placeholder="e.g., Deep Work, Social Media Break"
        />

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Mode Type
          </label>
          <div className="space-y-2">
            <label className="flex items-center">
              <input
                type="radio"
                value="blocklist"
                checked={formData.type === 'blocklist'}
                onChange={(e) => setFormData(prev => ({ ...prev, type: e.target.value as any }))}
                className="mr-2"
              />
              <span className="text-sm">Blocklist (block specified sites)</span>
            </label>
            <label className="flex items-center">
              <input
                type="radio"
                value="allowlist"
                checked={formData.type === 'allowlist'}
                onChange={(e) => setFormData(prev => ({ ...prev, type: e.target.value as any }))}
                className="mr-2"
              />
              <span className="text-sm">Allowlist (allow only specified sites)</span>
            </label>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Websites
          </label>
          <div className="flex space-x-2 mb-2">
            <Input
              placeholder="example.com"
              value={formData.urlInput}
              onChange={(e) => setFormData(prev => ({ ...prev, urlInput: e.target.value }))}
              onKeyDown={(e) => e.key === 'Enter' && addUrl()}
            />
            <Button onClick={addUrl} disabled={!formData.urlInput.trim()}>
              Add
            </Button>
          </div>
          {formData.urls.length > 0 && (
            <div className="space-y-1">
              {formData.urls.map(url => (
                <div key={url} className="flex items-center justify-between bg-gray-50 px-3 py-2 rounded">
                  <span className="text-sm">{url}</span>
                  <button
                    onClick={() => removeUrl(url)}
                    className="text-red-500 hover:text-red-700 text-sm"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default Options;