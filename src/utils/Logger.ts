import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

/**
 * Log level enum
 */
export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3
}

/**
 * Log entry interface
 */
export interface LogEntry {
  timestamp: number;
  level: LogLevel;
  message: string;
  data?: any;
}

/**
 * Logger configuration
 */
export interface LoggerConfig {
  level: LogLevel;
  directory: string;
  maxFileSize: number;
  maxFiles: number;
  consoleOutput: boolean;
}

/**
 * Logger class
 */
export class Logger {
  private config: LoggerConfig;
  private currentLogFile: string | null = null;
  private logStream: fs.WriteStream | null = null;

  constructor(config?: Partial<LoggerConfig>) {
    this.config = {
      level: LogLevel.INFO,
      directory: path.join(os.homedir(), '.rdp-client', 'logs'),
      maxFileSize: 10 * 1024 * 1024, // 10MB
      maxFiles: 5,
      consoleOutput: true,
      ...config
    };

    this.initialize();
  }

  /**
   * Initialize logger
   */
  private initialize(): void {
    // Create log directory
    if (!fs.existsSync(this.config.directory)) {
      fs.mkdirSync(this.config.directory, { recursive: true });
    }

    // Create new log file
    this.rotateLogFile();
  }

  /**
   * Rotate log file
   */
  private rotateLogFile(): void {
    // Close existing stream
    if (this.logStream) {
      this.logStream.end();
    }

    // Generate new log file name
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    this.currentLogFile = path.join(this.config.directory, `rdp-client-${timestamp}.log`);

    // Create new write stream
    this.logStream = fs.createWriteStream(this.currentLogFile, { flags: 'a' });

    // Clean old log files
    this.cleanOldLogs();
  }

  /**
   * Clean old log files
   */
  private cleanOldLogs(): void {
    try {
      const files = fs.readdirSync(this.config.directory)
        .filter(f => f.endsWith('.log'))
        .map(f => ({
          name: f,
          path: path.join(this.config.directory, f),
          time: fs.statSync(path.join(this.config.directory, f)).mtime.getTime()
        }))
        .sort((a, b) => b.time - a.time);

      // Remove old files exceeding max count
      if (files.length > this.config.maxFiles) {
        files.slice(this.config.maxFiles).forEach(file => {
          fs.unlinkSync(file.path);
        });
      }
    } catch (error) {
      console.error('Failed to clean old logs:', error);
    }
  }

  /**
   * Check if file needs rotation
   */
  private checkRotation(): void {
    if (!this.currentLogFile) return;

    try {
      const stats = fs.statSync(this.currentLogFile);
      if (stats.size >= this.config.maxFileSize) {
        this.rotateLogFile();
      }
    } catch (error) {
      // File doesn't exist, create new
      this.rotateLogFile();
    }
  }

  /**
   * Write log entry
   */
  private write(level: LogLevel, message: string, data?: any): void {
    if (level < this.config.level) {
      return; // Skip logs below configured level
    }

    const entry: LogEntry = {
      timestamp: Date.now(),
      level,
      message,
      data
    };

    const logLine = this.formatLogEntry(entry);

    // Write to file
    if (this.logStream) {
      this.checkRotation();
      this.logStream.write(logLine + '\n');
    }

    // Output to console
    if (this.config.consoleOutput) {
      this.consoleOutput(level, logLine);
    }
  }

  /**
   * Format log entry
   */
  private formatLogEntry(entry: LogEntry): string {
    const timestamp = new Date(entry.timestamp).toISOString();
    const level = LogLevel[entry.level];
    const data = entry.data ? ` | ${JSON.stringify(entry.data)}` : '';
    return `[${timestamp}] [${level}] ${entry.message}${data}`;
  }

  /**
   * Output to console with colors
   */
  private consoleOutput(level: LogLevel, message: string): void {
    switch (level) {
      case LogLevel.DEBUG:
        console.debug(message);
        break;
      case LogLevel.INFO:
        console.info(message);
        break;
      case LogLevel.WARN:
        console.warn(message);
        break;
      case LogLevel.ERROR:
        console.error(message);
        break;
    }
  }

  /**
   * Debug log
   */
  debug(message: string, data?: any): void {
    this.write(LogLevel.DEBUG, message, data);
  }

  /**
   * Info log
   */
  info(message: string, data?: any): void {
    this.write(LogLevel.INFO, message, data);
  }

  /**
   * Warning log
   */
  warn(message: string, data?: any): void {
    this.write(LogLevel.WARN, message, data);
  }

  /**
   * Error log
   */
  error(message: string, data?: any): void {
    this.write(LogLevel.ERROR, message, data);
  }

  /**
   * Set log level
   */
  setLevel(level: LogLevel): void {
    this.config.level = level;
  }

  /**
   * Get current log file path
   */
  getCurrentLogFile(): string | null {
    return this.currentLogFile;
  }

  /**
   * Close logger
   */
  close(): void {
    if (this.logStream) {
      this.logStream.end();
      this.logStream = null;
    }
  }

  /**
   * Read logs from file
   */
  readLogs(limit?: number): LogEntry[] {
    if (!this.currentLogFile) {
      return [];
    }

    try {
      const content = fs.readFileSync(this.currentLogFile, 'utf-8');
      const lines = content.split('\n').filter(l => l.trim());
      
      const entries: LogEntry[] = [];
      for (const line of lines) {
        try {
          const match = line.match(/\[(.+?)\] \[(.+?)\] (.+)/);
          if (match) {
            const [, timestamp, levelStr, message] = match;
            entries.push({
              timestamp: new Date(timestamp).getTime(),
              level: LogLevel[levelStr as keyof typeof LogLevel],
              message
            });
          }
        } catch (error) {
          // Skip invalid lines
        }
      }

      return limit ? entries.slice(-limit) : entries;
    } catch (error) {
      console.error('Failed to read logs:', error);
      return [];
    }
  }
}

// Global logger instance
let globalLogger: Logger | null = null;

/**
 * Get global logger instance
 */
export function getLogger(): Logger {
  if (!globalLogger) {
    globalLogger = new Logger();
  }
  return globalLogger;
}

/**
 * Initialize logger with custom config
 */
export function initLogger(config?: Partial<LoggerConfig>): Logger {
  globalLogger = new Logger(config);
  return globalLogger;
}
