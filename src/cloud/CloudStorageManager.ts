import { DeviceInfo, DeviceRegistryEntry } from '../device';
import { SessionInfo } from '../rdp';
import { AzureBlobStorageProvider, AzureStorageConfig } from './AzureBlobStorageProvider';
import { AWSS3StorageProvider, AWSS3Config } from './AWSS3StorageProvider';

/**
 * Cloud storage provider type
 */
export type CloudProvider = 'azure' | 'aws';

/**
 * Cloud storage configuration
 */
export type CloudStorageConfig = {
  provider: 'azure';
  config: AzureStorageConfig;
} | {
  provider: 'aws';
  config: AWSS3Config;
};

/**
 * Cloud Storage Manager
 * Unified interface for cloud storage operations
 */
export class CloudStorageManager {
  private provider: AzureBlobStorageProvider | AWSS3StorageProvider | null = null;
  private deviceId: string;
  private initialized = false;

  constructor(deviceId: string) {
    this.deviceId = deviceId;
  }

  /**
   * Initialize cloud storage with configuration
   */
  async initialize(config: CloudStorageConfig): Promise<void> {
    if (config.provider === 'azure') {
      this.provider = new AzureBlobStorageProvider(config.config);
    } else if (config.provider === 'aws') {
      this.provider = new AWSS3StorageProvider(config.config);
    } else {
      throw new Error(`Unsupported cloud provider: ${(config as any).provider}`);
    }

    await this.provider.initialize();
    this.initialized = true;
  }

  /**
   * Check if initialized
   */
  isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * Save device information to cloud
   */
  async saveDevice(deviceInfo: DeviceInfo): Promise<void> {
    this.ensureInitialized();
    await this.provider!.saveDevice(deviceInfo);
  }

  /**
   * Load device information from cloud
   */
  async loadDevice(deviceId: string): Promise<DeviceInfo | null> {
    this.ensureInitialized();
    return await this.provider!.loadDevice(deviceId);
  }

  /**
   * Load all devices from cloud
   */
  async loadDevices(): Promise<DeviceInfo[]> {
    this.ensureInitialized();
    return await this.provider!.loadAllDevices();
  }

  /**
   * Save session information to cloud
   */
  async saveSession(sessionInfo: SessionInfo): Promise<void> {
    this.ensureInitialized();
    await this.provider!.saveSession(sessionInfo);
  }

  /**
   * Load session information from cloud
   */
  async loadSession(deviceId: string, sessionId: string): Promise<SessionInfo | null> {
    this.ensureInitialized();
    return await this.provider!.loadSession(deviceId, sessionId);
  }

  /**
   * Load all sessions for current device
   */
  async loadDeviceSessions(deviceId?: string): Promise<SessionInfo[]> {
    this.ensureInitialized();
    const targetDeviceId = deviceId || this.deviceId;
    return await this.provider!.loadDeviceSessions(targetDeviceId);
  }

  /**
   * Save device registry to cloud
   */
  async saveDeviceRegistry(registry: DeviceRegistryEntry[]): Promise<void> {
    this.ensureInitialized();
    await this.provider!.saveDeviceRegistry(registry);
  }

  /**
   * Load device registry from cloud
   */
  async loadDeviceRegistry(): Promise<DeviceRegistryEntry[]> {
    this.ensureInitialized();
    return await this.provider!.loadDeviceRegistry();
  }

  /**
   * Sync device information (save current device to cloud)
   */
  async syncDevice(deviceInfo: DeviceInfo): Promise<void> {
    this.ensureInitialized();
    await this.saveDevice(deviceInfo);
  }

  /**
   * Sync all sessions (save all sessions to cloud)
   */
  async syncSessions(sessions: SessionInfo[]): Promise<void> {
    this.ensureInitialized();
    
    for (const session of sessions) {
      try {
        await this.saveSession(session);
      } catch (error) {
        console.warn(`Failed to sync session ${session.sessionId}:`, error);
      }
    }
  }

  /**
   * Get current device ID
   */
  getDeviceId(): string {
    return this.deviceId;
  }

  /**
   * Ensure provider is initialized
   */
  private ensureInitialized(): void {
    if (!this.initialized || !this.provider) {
      throw new Error('Cloud storage not initialized. Call initialize() first.');
    }
  }
}

/**
 * Create cloud storage manager with auto-initialization
 */
export async function createCloudStorage(
  deviceId: string,
  config: CloudStorageConfig
): Promise<CloudStorageManager> {
  const manager = new CloudStorageManager(deviceId);
  await manager.initialize(config);
  return manager;
}
