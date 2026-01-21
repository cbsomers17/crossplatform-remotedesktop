import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { CloudStorageConfig } from '../cloud';

/**
 * Application configuration
 */
export interface AppConfig {
  // Cloud storage
  cloudStorage?: CloudStorageConfig;
  
  // Security
  security: {
    encryptionEnabled: boolean;
    requireAuthentication: boolean;
    sessionTimeout: number;
  };
  
  // Display
  display: {
    defaultWidth: number;
    defaultHeight: number;
    colorDepth: number;
  };
  
  // Connection
  connection: {
    defaultPort: number;
    timeout: number;
    maxReconnectAttempts: number;
    reconnectDelay: number;
  };
  
  // Logging
  logging: {
    enabled: boolean;
    level: 'debug' | 'info' | 'warn' | 'error';
    directory: string;
    maxFileSize: number;
    maxFiles: number;
  };
  
  // UI
  ui: {
    theme: 'dark' | 'light';
    language: string;
  };
}

/**
 * Default configuration
 */
const DEFAULT_CONFIG: AppConfig = {
  security: {
    encryptionEnabled: true,
    requireAuthentication: true,
    sessionTimeout: 3600000 // 1 hour
  },
  display: {
    defaultWidth: 1920,
    defaultHeight: 1080,
    colorDepth: 32
  },
  connection: {
    defaultPort: 3389,
    timeout: 30000,
    maxReconnectAttempts: 3,
    reconnectDelay: 3000
  },
  logging: {
    enabled: true,
    level: 'info',
    directory: path.join(os.homedir(), '.rdp-client', 'logs'),
    maxFileSize: 10 * 1024 * 1024, // 10MB
    maxFiles: 5
  },
  ui: {
    theme: 'dark',
    language: 'en'
  }
};

/**
 * Configuration Manager
 */
export class ConfigManager {
  private config: AppConfig;
  private configPath: string;

  constructor(configPath?: string) {
    this.configPath = configPath || path.join(os.homedir(), '.rdp-client', 'config.json');
    this.config = { ...DEFAULT_CONFIG };
    this.load();
  }

  /**
   * Load configuration from file
   */
  load(): void {
    try {
      if (fs.existsSync(this.configPath)) {
        const data = fs.readFileSync(this.configPath, 'utf-8');
        const loaded = JSON.parse(data);
        this.config = this.mergeConfig(DEFAULT_CONFIG, loaded);
      } else {
        // Create default config file
        this.save();
      }
    } catch (error) {
      console.error('Failed to load config:', error);
      this.config = { ...DEFAULT_CONFIG };
    }
  }

  /**
   * Save configuration to file
   */
  save(): void {
    try {
      const dir = path.dirname(this.configPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      
      fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 2), 'utf-8');
    } catch (error) {
      console.error('Failed to save config:', error);
    }
  }

  /**
   * Get configuration
   */
  get(): AppConfig {
    return { ...this.config };
  }

  /**
   * Set configuration
   */
  set(config: Partial<AppConfig>): void {
    this.config = this.mergeConfig(this.config, config);
    this.save();
  }

  /**
   * Get specific config value
   */
  getValue<K extends keyof AppConfig>(key: K): AppConfig[K] {
    return this.config[key];
  }

  /**
   * Set specific config value
   */
  setValue<K extends keyof AppConfig>(key: K, value: AppConfig[K]): void {
    this.config[key] = value;
    this.save();
  }

  /**
   * Reset to default configuration
   */
  reset(): void {
    this.config = { ...DEFAULT_CONFIG };
    this.save();
  }

  /**
   * Merge configurations (deep merge)
   */
  private mergeConfig(target: any, source: any): any {
    const result = { ...target };
    
    for (const key in source) {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        result[key] = this.mergeConfig(target[key] || {}, source[key]);
      } else {
        result[key] = source[key];
      }
    }
    
    return result;
  }

  /**
   * Export configuration to JSON string
   */
  export(): string {
    return JSON.stringify(this.config, null, 2);
  }

  /**
   * Import configuration from JSON string
   */
  import(json: string): void {
    try {
      const imported = JSON.parse(json);
      this.config = this.mergeConfig(DEFAULT_CONFIG, imported);
      this.save();
    } catch (error) {
      throw new Error('Invalid configuration JSON');
    }
  }

  /**
   * Validate configuration
   */
  validate(): boolean {
    // Add validation logic
    if (!this.config.security) return false;
    if (!this.config.display) return false;
    if (!this.config.connection) return false;
    if (!this.config.logging) return false;
    if (!this.config.ui) return false;
    
    return true;
  }
}

// Singleton instance
let configManagerInstance: ConfigManager | null = null;

/**
 * Get singleton config manager instance
 */
export function getConfigManager(): ConfigManager {
  if (!configManagerInstance) {
    configManagerInstance = new ConfigManager();
  }
  return configManagerInstance;
}
