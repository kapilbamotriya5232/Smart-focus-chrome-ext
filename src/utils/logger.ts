// Centralized logging system for debugging
class Logger {
  private static instance: Logger;
  private isDevelopment = process.env.NODE_ENV !== 'production';
  private logHistory: Array<{
    timestamp: string;
    level: string;
    context: string;
    message: string;
    data?: any;
  }> = [];

  private constructor() {}

  static getInstance(): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger();
    }
    return Logger.instance;
  }

  private formatMessage(level: string, context: string, message: string): string {
    const timestamp = new Date().toISOString();
    return `[${timestamp}] [${level}] [${context}] ${message}`;
  }

  private addToHistory(level: string, context: string, message: string, data?: any) {
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      context,
      message,
      data
    };
    
    this.logHistory.push(entry);
    
    // Keep only last 100 entries
    if (this.logHistory.length > 100) {
      this.logHistory = this.logHistory.slice(-100);
    }
    
    // Save to chrome.storage for debugging
    try {
      chrome.storage.local.set({ debugLogs: this.logHistory });
    } catch (error) {
      // Silently fail if storage is not available
    }
  }

  debug(context: string, message: string, data?: any) {
    if (this.isDevelopment) {
      const formattedMessage = this.formatMessage('DEBUG', context, message);
      console.log(formattedMessage, data || '');
      this.addToHistory('DEBUG', context, message, data);
    }
  }

  info(context: string, message: string, data?: any) {
    const formattedMessage = this.formatMessage('INFO', context, message);
    console.info(formattedMessage, data || '');
    this.addToHistory('INFO', context, message, data);
  }

  warn(context: string, message: string, data?: any) {
    const formattedMessage = this.formatMessage('WARN', context, message);
    console.warn(formattedMessage, data || '');
    this.addToHistory('WARN', context, message, data);
  }

  error(context: string, message: string, error?: any) {
    const formattedMessage = this.formatMessage('ERROR', context, message);
    console.error(formattedMessage, error || '');
    this.addToHistory('ERROR', context, message, error);
  }

  async getHistory(): Promise<Array<any>> {
    try {
      const result = await chrome.storage.local.get('debugLogs');
      return result.debugLogs || this.logHistory;
    } catch (error) {
      return this.logHistory;
    }
  }

  clear() {
    this.logHistory = [];
    try {
      chrome.storage.local.remove('debugLogs');
    } catch (error) {
      // Silently fail
    }
  }
}

export const logger = Logger.getInstance();
