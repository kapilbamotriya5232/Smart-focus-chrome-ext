import React, { useState, useEffect } from 'react';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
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
import { formatDuration, calculateProductivityScore, getMotivationalMessage } from '../../utils/helpers';
import type { SiteLog, SiteCategory, PomodoroSession } from '../../types';
import Button from '../../components/Button';

const Dashboard: React.FC = () => {
  const [siteLog, setSiteLog] = useState<SiteLog>({});
  const [siteCategories, setSiteCategories] = useState<SiteCategory[]>([]);
  const [pomodoroSessions, setPomodoroSessions] = useState<PomodoroSession[]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState<'today' | 'week' | 'month'>('today');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      const [log, categories, sessions] = await Promise.all([
        StorageManager.getSiteLog(),
        StorageManager.getSiteCategories(),
        StorageManager.getPomodoroSessions()
      ]);

      setSiteLog(log);
      setSiteCategories(categories);
      setPomodoroSessions(sessions);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setIsLoading(false);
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

    dates.forEach(date => {
      const dayLog = siteLog[date] || {};
      Object.entries(dayLog).forEach(([domain, time]) => {
        totalTime += time;
        const category = siteCategories.find(cat => 
          cat.domains.some(d => domain.includes(d) || d.includes(domain))
        );
        if (category?.isProductive) {
          productiveTime += time;
        }
      });
    });

    const score = calculateProductivityScore(productiveTime, totalTime, 8);
    return { totalTime, productiveTime, score };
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
  const { totalTime, productiveTime, score } = getProductivityStats();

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
                  {getMotivationalMessage(score)}
                </p>
              </div>
              
              <div className="flex space-x-2">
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
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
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
              <div className="p-2 bg-green-100 rounded-md">
                <span className="text-2xl">🎯</span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Productive</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {formatDuration(productiveTime)}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-yellow-100 rounded-md">
                <span className="text-2xl">⚡</span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Score</p>
                <p className="text-2xl font-semibold text-gray-900">{score}%</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-red-100 rounded-md">
                <span className="text-2xl">🍅</span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Pomodoros</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {pomodoroSessions.filter(s => s.completed && s.type === 'focus').length}
                </p>
              </div>
            </div>
          </div>
        </div>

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

          {/* Daily Trend */}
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

        {/* Top Sites */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Top Sites</h3>
          {topSites.length > 0 ? (
            <div className="space-y-4">
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={topSites} layout="horizontal">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" tickFormatter={(value) => formatDuration(value)} />
                  <YAxis dataKey="domain" type="category" width={120} />
                  <Tooltip formatter={(value: number) => formatDuration(value)} />
                  <Bar dataKey="time" fill="#3b82f6" />
                </BarChart>
              </ResponsiveContainer>
              
              <div className="mt-6">
                <h4 className="text-sm font-medium text-gray-700 mb-3">Detailed Breakdown</h4>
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
              </div>
            </div>
          ) : (
            <div className="text-center py-12 text-gray-500">
              No site data available for selected period
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;