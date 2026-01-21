import { BlobServiceClient, ContainerClient } from '@azure/storage-blob';
import { DeviceInfo, DeviceRegistryEntry } from '../device';
import { SessionInfo } from '../rdp';

/**
 * Azure Storage Provider Configuration
 */
export interface AzureStorageConfig {
  accountName: string;
  containerName: string;
  sasToken?: string;
  connectionString?: string;
}

/**
 * Azure Blob Storage Provider
 */
export class AzureBlobStorageProvider {
  private blobServiceClient: BlobServiceClient;
  private containerClient: ContainerClient;
  private config: AzureStorageConfig;

  constructor(config: AzureStorageConfig) {
    this.config = config;
    
    // Initialize blob service client
    if (config.connectionString) {
      this.blobServiceClient = BlobServiceClient.fromConnectionString(config.connectionString);
    } else if (config.sasToken) {
      const accountUrl = `https://${config.accountName}.blob.core.windows.net`;
      this.blobServiceClient = new BlobServiceClient(`${accountUrl}?${config.sasToken}`);
    } else {
      throw new Error('Either connectionString or sasToken must be provided');
    }

    this.containerClient = this.blobServiceClient.getContainerClient(config.containerName);
  }

  /**
   * Initialize storage (create container if not exists)
   */
  async initialize(): Promise<void> {
    try {
      await this.containerClient.createIfNotExists();
    } catch (error) {
      console.error('Failed to initialize Azure storage:', error);
      throw error;
    }
  }

  /**
   * Upload data as JSON blob
   */
  async uploadJSON(blobName: string, data: any): Promise<void> {
    const blockBlobClient = this.containerClient.getBlockBlobClient(blobName);
    const content = JSON.stringify(data, null, 2);
    
    await blockBlobClient.upload(content, content.length, {
      blobHTTPHeaders: {
        blobContentType: 'application/json'
      }
    });
  }

  /**
   * Download blob as JSON
   */
  async downloadJSON(blobName: string): Promise<any> {
    const blockBlobClient = this.containerClient.getBlockBlobClient(blobName);
    
    try {
      const downloadResponse = await blockBlobClient.download();
      const content = await this.streamToString(downloadResponse.readableStreamBody!);
      return JSON.parse(content);
    } catch (error: any) {
      if (error.statusCode === 404) {
        return null;
      }
      throw error;
    }
  }

  /**
   * List blobs with prefix
   */
  async listBlobs(prefix: string): Promise<string[]> {
    const blobs: string[] = [];
    
    for await (const blob of this.containerClient.listBlobsFlat({ prefix })) {
      blobs.push(blob.name);
    }
    
    return blobs;
  }

  /**
   * Delete blob
   */
  async deleteBlob(blobName: string): Promise<void> {
    const blockBlobClient = this.containerClient.getBlockBlobClient(blobName);
    await blockBlobClient.deleteIfExists();
  }

  /**
   * Check if blob exists
   */
  async blobExists(blobName: string): Promise<boolean> {
    const blockBlobClient = this.containerClient.getBlockBlobClient(blobName);
    return await blockBlobClient.exists();
  }

  /**
   * Helper: Convert stream to string
   */
  private async streamToString(readableStream: NodeJS.ReadableStream): Promise<string> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      readableStream.on('data', (chunk) => {
        chunks.push(Buffer.from(chunk));
      });
      readableStream.on('end', () => {
        resolve(Buffer.concat(chunks).toString('utf-8'));
      });
      readableStream.on('error', reject);
    });
  }

  /**
   * Save device information
   */
  async saveDevice(deviceInfo: DeviceInfo): Promise<void> {
    const blobName = `devices/${deviceInfo.deviceId}.json`;
    await this.uploadJSON(blobName, deviceInfo);
  }

  /**
   * Load device information
   */
  async loadDevice(deviceId: string): Promise<DeviceInfo | null> {
    const blobName = `devices/${deviceId}.json`;
    return await this.downloadJSON(blobName);
  }

  /**
   * Load all devices
   */
  async loadAllDevices(): Promise<DeviceInfo[]> {
    const blobNames = await this.listBlobs('devices/');
    const devices: DeviceInfo[] = [];
    
    for (const blobName of blobNames) {
      try {
        const device = await this.downloadJSON(blobName);
        if (device) {
          devices.push(device);
        }
      } catch (error) {
        console.warn(`Failed to load device from ${blobName}:`, error);
      }
    }
    
    return devices;
  }

  /**
   * Save session information
   */
  async saveSession(sessionInfo: SessionInfo): Promise<void> {
    const blobName = `sessions/${sessionInfo.deviceId}/${sessionInfo.sessionId}.json`;
    await this.uploadJSON(blobName, sessionInfo);
  }

  /**
   * Load session information
   */
  async loadSession(deviceId: string, sessionId: string): Promise<SessionInfo | null> {
    const blobName = `sessions/${deviceId}/${sessionId}.json`;
    return await this.downloadJSON(blobName);
  }

  /**
   * Load all sessions for a device
   */
  async loadDeviceSessions(deviceId: string): Promise<SessionInfo[]> {
    const blobNames = await this.listBlobs(`sessions/${deviceId}/`);
    const sessions: SessionInfo[] = [];
    
    for (const blobName of blobNames) {
      try {
        const session = await this.downloadJSON(blobName);
        if (session) {
          sessions.push(session);
        }
      } catch (error) {
        console.warn(`Failed to load session from ${blobName}:`, error);
      }
    }
    
    return sessions;
  }

  /**
   * Save device registry
   */
  async saveDeviceRegistry(registry: DeviceRegistryEntry[]): Promise<void> {
    const blobName = 'registry/devices.json';
    await this.uploadJSON(blobName, {
      devices: registry,
      lastUpdated: Date.now()
    });
  }

  /**
   * Load device registry
   */
  async loadDeviceRegistry(): Promise<DeviceRegistryEntry[]> {
    const blobName = 'registry/devices.json';
    const data = await this.downloadJSON(blobName);
    return data?.devices || [];
  }
}
