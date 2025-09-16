export function formatTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  } else if (minutes > 0) {
    return `${minutes}m ${remainingSeconds}s`;
  } else {
    return `${remainingSeconds}s`;
  }
}

export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  if (hours > 0) {
    if (minutes > 0) {
      return `${hours}h ${minutes}m ${remainingSeconds}s`;
    } else if (remainingSeconds > 0) {
      return `${hours}h ${remainingSeconds}s`;
    } else {
      return `${hours}h`;
    }
  } else if (minutes > 0) {
    if (remainingSeconds > 0) {
      return `${minutes} min ${remainingSeconds} secs`;
    } else {
      return `${minutes} min`;
    }
  } else {
    return `${remainingSeconds} secs`;
  }
}

export function getDomainFromUrl(url: string): string {
  try {
    const urlObj = new URL(url);
    return urlObj.hostname.replace('www.', '');
  } catch {
    return '';
  }
}

export function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

export function calculateProductivityScore(
  focusTime: number,
  totalTime: number,
  targetHours: number
): number {
  if (totalTime === 0) return 0;
  
  const productivityRatio = focusTime / totalTime;
  const targetSeconds = targetHours * 3600;
  const timeRatio = Math.min(totalTime / targetSeconds, 1);
  
  return Math.round((productivityRatio * 0.7 + timeRatio * 0.3) * 100);
}

export function getTimeOfDay(): 'morning' | 'afternoon' | 'evening' | 'night' {
  const hour = new Date().getHours();
  
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

export function getMotivationalMessage(score: number): string {
  const timeOfDay = getTimeOfDay();
  const greeting = {
    morning: 'Good morning',
    afternoon: 'Good afternoon',
    evening: 'Good evening',
    night: 'Good night',
  }[timeOfDay];

  if (score >= 80) {
    return `${greeting}! Excellent focus today! 🎯`;
  } else if (score >= 60) {
    return `${greeting}! Good productivity levels! 👍`;
  } else if (score >= 40) {
    return `${greeting}! Room for improvement. You've got this! 💪`;
  } else {
    return `${greeting}! Let's refocus and make progress! 🚀`;
  }
}

export function debounce<T extends (...args: any[]) => any>(
  func: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: NodeJS.Timeout;
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => func(...args), delay);
  };
}
