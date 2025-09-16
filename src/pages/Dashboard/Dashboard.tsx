import React, { useState, useEffect } from 'react';
import {
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LineChart,
  Line,
  ResponsiveContainer
} from 'recharts';
import { format, subDays } from 'date-fns';
import { StorageManager } from '../../utils/storage';
import { formatDuration, getMotivationalMessage } from '../../utils/helpers';
import type { SiteLog, SiteCategory, FocusMode } from '../../types';
import Button from '../../components/Button';
import YouTubeSection from './YouTubeSection';

const Dashboard: React.FC = () => {
  const [siteLog, setSiteLog] = useState<SiteLog>({});
  const [siteCategories, setSiteCategories] = useState<SiteCategory[]>([]);
  const [_focusModes, setFocusModes] = useState<FocusMode[]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState<'today' | 'week' | 'month' | 'custom'>('today');
  const [selectedDate, setSelectedDate] = useState<string>(format(new Date(), 'yyyy-MM-dd'));
  const [activeTab, setActiveTab] = useState<'general' | 'youtube'>('general');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      const [log, categories, modes] = await Promise.all([
        StorageManager.getSiteLog(),
        StorageManager.getSiteCategories(),
        StorageManager.getFocusModes()
      ]);

      setSiteLog(log);
      setSiteCategories(categories);
      setFocusModes(modes);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await loadDashboardData();
      // Force re-render of YouTube section by changing key
      setActiveTab(prev => prev);
    } catch (error) {
      console.error('Error refreshing dashboard:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const getDateRange = () => {
    const today = new Date();
    switch (selectedPeriod) {
      case 'today':
        return [format(today, 'yyyy-MM-dd')];
      case 'week':
        return Array.from({ length: 7 }, (_, i) => 
          format(subDays(today, i), 'yyyy-MM-dd')
        ).reverse();
      case 'month':
        return Array.from({ length: 30 }, (_, i) => 
          format(subDays(today, i), 'yyyy-MM-dd')
        ).reverse();
      case 'custom':
        return [selectedDate];
      default:
        return [format(today, 'yyyy-MM-dd')];
    }
  };

  const getCategoryName = (domain: string): string => {
    const category = siteCategories.find(cat => 
      cat.domains.some(d => domain.includes(d) || d.includes(domain))
    );
    return category?.name || 'Other';
  };

  const getTimeByCategory = (dates: string[]) => {
    const categoryTime: Record<string, number> = {};
    
    dates.forEach(date => {
      const dayLog = siteLog[date] || {};
      Object.entries(dayLog).forEach(([domain, time]) => {
        const category = getCategoryName(domain);
        categoryTime[category] = (categoryTime[category] || 0) + time;
      });
    });

    return Object.entries(categoryTime)
      .map(([name, time]) => ({ name, time }))
      .sort((a, b) => b.time - a.time);
  };

  const getTopSites = (dates: string[], limit: number = 10) => {
    const siteTime: Record<string, number> = {};
    
    dates.forEach(date => {
      const dayLog = siteLog[date] || {};
      Object.entries(dayLog).forEach(([domain, time]) => {
        siteTime[domain] = (siteTime[domain] || 0) + time;
      });
    });

    return Object.entries(siteTime)
      .map(([domain, time]) => ({ domain, time, category: getCategoryName(domain) }))
      .sort((a, b) => b.time - a.time)
      .slice(0, limit);
  };

  const getDailyTrend = () => {
    const dates = getDateRange();
    return dates.map(date => {
      const dayLog = siteLog[date] || {};
      const totalTime = Object.values(dayLog).reduce((sum, time) => sum + time, 0);
      const productiveTime = Object.entries(dayLog).reduce((sum, [domain, time]) => {
        const category = siteCategories.find(cat => 
          cat.domains.some(d => domain.includes(d) || d.includes(domain))
        );
        return sum + (category?.isProductive ? time : 0);
      }, 0);
      
      return {
        date: format(new Date(date), 'MMM dd'),
        total: totalTime / 3600, // Convert to hours
        productive: productiveTime / 3600,
        distracted: (totalTime - productiveTime) / 3600
      };
    });
  };

  const getProductivityStats = () => {
    const dates = getDateRange();
    let totalTime = 0;
    let productiveTime = 0;
    let mostTimeSpent = { domain: 'N/A', time: 0 };
    let focusModeTime = 0;
    
    // Calculate site time
    const siteTime: Record<string, number> = {};
    dates.forEach(date => {
      const dayLog = siteLog[date] || {};
      Object.entries(dayLog).forEach(([domain, time]) => {
        totalTime += time;
        siteTime[domain] = (siteTime[domain] || 0) + time;
        const category = siteCategories.find(cat => 
          cat.domains.some(d => domain.includes(d) || d.includes(domain))
        );
        if (category?.isProductive) {
          productiveTime += time;
        }
      });
    });
    
    // Find most time spent
    Object.entries(siteTime).forEach(([domain, time]) => {
      if (time > mostTimeSpent.time) {
        mostTimeSpent = { domain, time };
      }
    });
    
    // Calculate focus mode time (stored in localStorage)
    const focusSessions = JSON.parse(localStorage.getItem('focusModeSessions') || '[]');
    focusSessions.forEach((session: any) => {
      if (dates.includes(format(new Date(session.date), 'yyyy-MM-dd'))) {
        focusModeTime += session.duration || 0;
      }
    });

    return { totalTime, productiveTime, mostTimeSpent, focusModeTime };
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  const dates = getDateRange();
  const categoryData = getTimeByCategory(dates);
  const topSites = getTopSites(dates);
  const dailyTrend = getDailyTrend();
  const { totalTime, mostTimeSpent, focusModeTime } = getProductivityStats();

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="py-6">
            <div className="flex justify-between items-center">
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Analytics Dashboard</h1>
                <p className="mt-2 text-sm text-gray-600">
                  {getMotivationalMessage(totalTime > 0 ? 50 : 0)}
                </p>
              </div>
              
              <div className="flex items-center space-x-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleRefresh}
                  disabled={isRefreshing}
                  className="mr-2"
                  title="Refresh data"
                >
                  {isRefreshing ? '⟳' : '↻'} Refresh
                </Button>
                <div className="flex items-center space-x-2">
                  {(['today', 'week', 'month'] as const).map(period => (
                    <Button
                      key={period}
                      variant={selectedPeriod === period ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => setSelectedPeriod(period)}
                    >
                      {period.charAt(0).toUpperCase() + period.slice(1)}
                    </Button>
                  ))}
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => {
                      setSelectedDate(e.target.value);
                      setSelectedPeriod('custom');
                    }}
                    className="px-3 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                    max={format(new Date(), 'yyyy-MM-dd')}
                  />
                </div>
                <div className="flex items-center space-x-2 ml-4">
                  <Button
                    variant={activeTab === 'general' ? 'primary' : 'ghost'}
                    size="sm"
                    onClick={() => setActiveTab('general')}
                  >
                    General
                  </Button>
                  <Button
                    variant={activeTab === 'youtube' ? 'primary' : 'ghost'}
                    size="sm"
                    onClick={() => setActiveTab('youtube')}
                  >
                    YouTube
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'general' ? (
          <>
            {/* Stats Cards - Only 3 cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-primary-100 rounded-md">
                <span className="text-2xl">📊</span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Time</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {formatDuration(totalTime)}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-blue-100 rounded-md">
                <span className="text-2xl">🏆</span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Most Time On</p>
                <p className="text-lg font-semibold text-gray-900 truncate">
                  {mostTimeSpent.domain}
                </p>
                <p className="text-sm text-gray-500">
                  {formatDuration(mostTimeSpent.time)}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-green-100 rounded-md">
                <span className="text-2xl">🎯</span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Focus Mode Time</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {formatDuration(focusModeTime)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Conditional Display Based on Period */}
        {selectedPeriod === 'custom' || selectedPeriod === 'today' ? (
          // Show only categories for single day
          <div className="mb-8">
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Time by Category</h3>
              {categoryData.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={categoryData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={(entry) => `${entry.name}: ${formatDuration(Number(entry.value) || 0)}`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="time"
                    >
                      {categoryData.map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={siteCategories.find(cat => cat.name === entry.name)?.color || '#94a3b8'} 
                        />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number) => formatDuration(value)} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="text-center py-12 text-gray-500">
                  {selectedPeriod === 'custom' ? 'No data available for this date' : 'No data available for selected period'}
                </div>
              )}
            </div>
          </div>
        ) : (
          // Show both for week/month
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
            {/* Category Breakdown */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Time by Category</h3>
              {categoryData.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={categoryData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={(entry) => `${entry.name}: ${formatDuration(Number(entry.value) || 0)}`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="time"
                    >
                      {categoryData.map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={siteCategories.find(cat => cat.name === entry.name)?.color || '#94a3b8'} 
                        />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number) => formatDuration(value)} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="text-center py-12 text-gray-500">
                  No data available for selected period
                </div>
              )}
            </div>

            {/* Daily Trend - Only for week/month */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Daily Trend (Hours)</h3>
              {dailyTrend.some(d => d.total > 0) ? (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={dailyTrend}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip formatter={(value: number) => `${value.toFixed(1)}h`} />
                    <Legend />
                    <Line 
                      type="monotone" 
                      dataKey="productive" 
                      stroke="#22c55e" 
                      name="Productive" 
                      strokeWidth={2}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="distracted" 
                      stroke="#ef4444" 
                      name="Distracted" 
                      strokeWidth={2}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="text-center py-12 text-gray-500">
                  No activity data for selected period
                </div>
              )}
            </div>
          </div>
        )}

        {/* Detailed Breakdown - No graph, only list */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Detailed Breakdown</h3>
          {topSites.length > 0 ? (
            <div className="space-y-2">
              {topSites.map((site, index) => (
                <div key={site.domain} className="flex items-center justify-between py-2 border-b border-gray-100">
                  <div className="flex items-center space-x-3">
                    <span className="text-sm text-gray-500">#{index + 1}</span>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{site.domain}</p>
                      <p className="text-xs text-gray-500">{site.category}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-gray-900">
                      {formatDuration(site.time)}
                    </p>
                    <p className="text-xs text-gray-500">
                      {((site.time / totalTime) * 100).toFixed(1)}%
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-gray-500">
              {selectedPeriod === 'custom' ? 'No data available for this date' : 'No site data available for selected period'}
            </div>
          )}
        </div>
          </>
        ) : (
          <YouTubeSection 
            key={`youtube-${isRefreshing}`}
            selectedPeriod={selectedPeriod} 
            selectedDate={selectedDate} 
          />
        )}
      </div>

      {/* Footer */}
      <div className="mt-12 pt-6 border-t border-gray-100">
        <div className="pb-4">
          <p className="text-center text-xs text-gray-400">
            © 2025 Smart Focus Companion • Developed by Kapil Bamotriya
          </p>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;