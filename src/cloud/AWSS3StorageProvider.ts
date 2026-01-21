import * as AWS from 'aws-sdk';
import { DeviceInfo, DeviceRegistryEntry } from '../device';
import { SessionInfo } from '../rdp';

/**
 * AWS S3 Storage Provider Configuration
 */
export interface AWSS3Config {
  region: string;
  bucketName: string;
  accessKeyId?: string;
  secretAccessKey?: string;
}

/**
 * AWS S3 Storage Provider
 */
export class AWSS3StorageProvider {
  private s3: any; // Use any to avoid AWS SDK v2 type issues
  private config: AWSS3Config;

  constructor(config: AWSS3Config) {
    this.config = config;
    
    // Initialize S3 client
    this.s3 = new AWS.S3({
      region: config.region,
      ...(config.accessKeyId && config.secretAccessKey && {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey
      })
    });
  }

  /**
   * Initialize storage (create bucket if not exists)
   */
  async initialize(): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      this.s3.headBucket({ Bucket: this.config.bucketName }, (err: any) => {
        if (err) {
          if (err.code === 'NotFound') {
            this.s3.createBucket({
              Bucket: this.config.bucketName,
              CreateBucketConfiguration: {
                LocationConstraint: this.config.region
              }
            }, (createErr: any) => {
              if (createErr) reject(createErr);
              else resolve();
            });
          } else {
            reject(err);
          }
        } else {
          resolve();
        }
      });
    });
  }

  /**
   * Upload data as JSON
   */
  async uploadJSON(key: string, data: any): Promise<void> {
    const content = JSON.stringify(data, null, 2);
    
    return new Promise<void>((resolve, reject) => {
      this.s3.putObject({
        Bucket: this.config.bucketName,
        Key: key,
        Body: content,
        ContentType: 'application/json'
      }, (err: any) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }

  /**
   * Download object as JSON
   */
  async downloadJSON(key: string): Promise<any> {
    return new Promise((resolve, reject) => {
      this.s3.getObject({
        Bucket: this.config.bucketName,
        Key: key
      }, (err: any, data: any) => {
        if (err) {
          if (err.code === 'NoSuchKey') {
            resolve(null);
          } else {
            reject(err);
          }
        } else {
          const content = data.Body?.toString('utf-8');
          resolve(content ? JSON.parse(content) : null);
        }
      });
    });
  }

  /**
   * List objects with prefix
   */
  async listObjects(prefix: string): Promise<string[]> {
    return new Promise((resolve, reject) => {
      this.s3.listObjectsV2({
        Bucket: this.config.bucketName,
        Prefix: prefix
      }, (err: any, data: any) => {
        if (err) reject(err);
        else resolve(data.Contents?.map((obj: any) => obj.Key!) || []);
      });
    });
  }

  /**
   * Delete object
   */
  async deleteObject(key: string): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      this.s3.deleteObject({
        Bucket: this.config.bucketName,
        Key: key
      }, (err: any) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }

  /**
   * Check if object exists
   */
  async objectExists(key: string): Promise<boolean> {
    return new Promise((resolve, reject) => {
      this.s3.headObject({
        Bucket: this.config.bucketName,
        Key: key
      }, (err: any) => {
        if (err) {
          if (err.code === 'NotFound') {
            resolve(false);
          } else {
            reject(err);
          }
        } else {
          resolve(true);
        }
      });
    });
  }

  /**
   * Save device information
   */
  async saveDevice(deviceInfo: DeviceInfo): Promise<void> {
    const key = `devices/${deviceInfo.deviceId}.json`;
    await this.uploadJSON(key, deviceInfo);
  }

  /**
   * Load device information
   */
  async loadDevice(deviceId: string): Promise<DeviceInfo | null> {
    const key = `devices/${deviceId}.json`;
    return await this.downloadJSON(key);
  }

  /**
   * Load all devices
   */
  async loadAllDevices(): Promise<DeviceInfo[]> {
    const keys = await this.listObjects('devices/');
    const devices: DeviceInfo[] = [];
    
    for (const key of keys) {
      try {
        const device = await this.downloadJSON(key);
        if (device) {
          devices.push(device);
        }
      } catch (error) {
        console.warn(`Failed to load device from ${key}:`, error);
      }
    }
    
    return devices;
  }

  /**
   * Save session information
   */
  async saveSession(sessionInfo: SessionInfo): Promise<void> {
    const key = `sessions/${sessionInfo.deviceId}/${sessionInfo.sessionId}.json`;
    await this.uploadJSON(key, sessionInfo);
  }

  /**
   * Load session information
   */
  async loadSession(deviceId: string, sessionId: string): Promise<SessionInfo | null> {
    const key = `sessions/${deviceId}/${sessionId}.json`;
    return await this.downloadJSON(key);
  }

  /**
   * Load all sessions for a device
   */
  async loadDeviceSessions(deviceId: string): Promise<SessionInfo[]> {
    const keys = await this.listObjects(`sessions/${deviceId}/`);
    const sessions: SessionInfo[] = [];
    
    for (const key of keys) {
      try {
        const session = await this.downloadJSON(key);
        if (session) {
          sessions.push(session);
        }
      } catch (error) {
        console.warn(`Failed to load session from ${key}:`, error);
      }
    }
    
    return sessions;
  }

  /**
   * Save device registry
   */
  async saveDeviceRegistry(registry: DeviceRegistryEntry[]): Promise<void> {
    const key = 'registry/devices.json';
    await this.uploadJSON(key, {
      devices: registry,
      lastUpdated: Date.now()
    });
  }

  /**
   * Load device registry
   */
  async loadDeviceRegistry(): Promise<DeviceRegistryEntry[]> {
    const key = 'registry/devices.json';
    const data = await this.downloadJSON(key);
    return data?.devices || [];
  }
}
