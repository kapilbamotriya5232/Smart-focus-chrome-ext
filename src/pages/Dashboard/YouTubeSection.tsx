import React, { useState, useEffect } from 'react';
import { formatDuration } from '../../utils/helpers';
import { StorageManager } from '../../utils/storage';
import type { YouTubeVideoLog, YouTubeVideoEntry } from '../../types';
import { format, subDays } from 'date-fns';

interface YouTubeSectionProps {
  selectedPeriod: 'today' | 'week' | 'month' | 'custom';
  selectedDate: string;
}

const YouTubeSection: React.FC<YouTubeSectionProps> = ({ selectedPeriod, selectedDate }) => {
  const [youtubeLog, setYouTubeLog] = useState<YouTubeVideoLog>({});
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadYouTubeData();
  }, [selectedPeriod, selectedDate]);

  const loadYouTubeData = async () => {
    try {
      setIsLoading(true);
      const log = await StorageManager.getYouTubeLog();
      setYouTubeLog(log);
    } catch (error) {
      console.error('Error loading YouTube data:', error);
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
      case 'custom':
        return [selectedDate];
      default:
        return [format(today, 'yyyy-MM-dd')];
    }
  };

  const getYouTubeStats = () => {
    const dates = getDateRange();
    let totalVideos = 0;
    let totalWatchTime = 0;
    let uniqueVideos = new Set<string>();
    let channelTime: Record<string, number> = {};
    let videoList: YouTubeVideoEntry[] = [];

    dates.forEach(date => {
      const dayLog = youtubeLog[date];
      if (dayLog) {
        Object.values(dayLog).forEach(video => {
          uniqueVideos.add(video.videoId);
          totalVideos++;
          totalWatchTime += video.totalWatchTime;
          
          // Track time per channel
          if (video.channel) {
            channelTime[video.channel] = (channelTime[video.channel] || 0) + video.totalWatchTime;
          }
          
          videoList.push(video);
        });
      }
    });

    // Sort videos by watch time
    videoList.sort((a, b) => b.totalWatchTime - a.totalWatchTime);

    // Sort channels by watch time
    const topChannels = Object.entries(channelTime)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5);

    return {
      totalVideos: uniqueVideos.size,
      totalWatchTime,
      topVideos: videoList.slice(0, 10),
      topChannels,
      shortsCount: videoList.filter(v => v.isShort).length,
      averageCompletion: videoList.length > 0 
        ? videoList.reduce((acc, v) => acc + v.completionPercentage, 0) / videoList.length
        : 0
    };
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-gray-500">Loading YouTube data...</div>
      </div>
    );
  }

  const stats = getYouTubeStats();

  if (stats.totalVideos === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        No YouTube videos watched during this period
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg shadow p-4">
          <h3 className="text-sm font-medium text-gray-500">Total Videos</h3>
          <p className="text-2xl font-bold text-gray-900 mt-1">{stats.totalVideos}</p>
          {stats.shortsCount > 0 && (
            <p className="text-xs text-gray-500 mt-1">Including {stats.shortsCount} Shorts</p>
          )}
        </div>
        
        <div className="bg-white rounded-lg shadow p-4">
          <h3 className="text-sm font-medium text-gray-500">Total Watch Time</h3>
          <p className="text-2xl font-bold text-gray-900 mt-1">
            {formatDuration(stats.totalWatchTime)}
          </p>
        </div>
        
        <div className="bg-white rounded-lg shadow p-4">
          <h3 className="text-sm font-medium text-gray-500">Avg. Completion</h3>
          <p className="text-2xl font-bold text-gray-900 mt-1">
            {stats.averageCompletion.toFixed(0)}%
          </p>
        </div>
      </div>

      {/* Two columns for videos and channels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Videos */}
        <div className="bg-white rounded-lg shadow">
          <div className="p-4 border-b">
            <h2 className="text-lg font-semibold">Most Watched Videos</h2>
          </div>
          <div className="p-4">
            <div className="space-y-3">
              {stats.topVideos.map((video, index) => (
                <div key={`${video.videoId}-${index}`} className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-gray-500 flex-shrink-0">#{index + 1}</span>
                      {video.isShort && (
                        <span className="px-1.5 py-0.5 bg-red-100 text-red-700 text-xs rounded-full">
                          Short
                        </span>
                      )}
                    </div>
                    <a 
                      href={`https://youtube.com/watch?v=${video.videoId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-medium text-gray-900 hover:text-primary-600 truncate mt-1 block transition-colors"
                      title={video.title}
                    >
                      {video.title}
                    </a>
                    <p className="text-xs text-gray-500 truncate">{video.channel}</p>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-xs text-gray-600">
                        {formatDuration(video.totalWatchTime)}
                      </span>
                      {video.duration > 0 && (
                        <>
                          <span className="text-xs text-gray-400">•</span>
                          <span className="text-xs text-gray-600">
                            {video.completionPercentage.toFixed(0)}% watched
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              
              {stats.topVideos.length === 0 && (
                <p className="text-sm text-gray-500 text-center py-4">
                  No videos watched yet
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Top Channels */}
        <div className="bg-white rounded-lg shadow">
          <div className="p-4 border-b">
            <h2 className="text-lg font-semibold">Top Channels</h2>
          </div>
          <div className="p-4">
            <div className="space-y-3">
              {stats.topChannels.map(([channel, time], index) => (
                <div key={channel} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-500">#{index + 1}</span>
                    <p className="text-sm font-medium text-gray-900 truncate">{channel}</p>
                  </div>
                  <span className="text-sm text-gray-600 flex-shrink-0">
                    {formatDuration(time)}
                  </span>
                </div>
              ))}
              
              {stats.topChannels.length === 0 && (
                <p className="text-sm text-gray-500 text-center py-4">
                  No channel data available
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default YouTubeSection;