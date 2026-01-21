import * as os from 'os';
import * as crypto from 'crypto';
import { machineId } from 'node-machine-id';
import * as si from 'systeminformation';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Device information interface
 */
export interface DeviceInfo {
  deviceId: string;
  hostname: string;
  platform: string;
  architecture: string;
  osVersion: string;
  cpuModel: string;
  totalMemory: number;
  macAddresses: string[];
  timestamp: number;
  fingerprint: string;
}

/**
 * Device Identifier Class
 * Generates and manages unique device identification across platforms
 */
export class DeviceIdentifier {
  private deviceIdCache: string | null = null;
  private deviceInfoCache: DeviceInfo | null = null;
  private cacheFilePath: string;

  constructor(cacheDirectory?: string) {
    const baseDir = cacheDirectory || path.join(os.homedir(), '.rdp-client');
    if (!fs.existsSync(baseDir)) {
      fs.mkdirSync(baseDir, { recursive: true });
    }
    this.cacheFilePath = path.join(baseDir, 'device-id.json');
  }

  /**
   * Get unique device ID (cached or generate new)
   */
  async getDeviceId(): Promise<string> {
    if (this.deviceIdCache !== null) {
      return this.deviceIdCache;
    }

    // Try to load from cache
    if (fs.existsSync(this.cacheFilePath)) {
      try {
        const cached = JSON.parse(fs.readFileSync(this.cacheFilePath, 'utf-8'));
        this.deviceIdCache = cached.deviceId;
        if (this.deviceIdCache !== null) {
          return this.deviceIdCache;
        }
      } catch (error) {
        console.warn('Failed to load cached device ID:', error);
      }
    }

    // Generate new device ID
    this.deviceIdCache = await this.generateDeviceId();
    
    // Cache for future use
    try {
      fs.writeFileSync(this.cacheFilePath, JSON.stringify({ deviceId: this.deviceIdCache }), 'utf-8');
    } catch (error) {
      console.warn('Failed to cache device ID:', error);
    }

    return this.deviceIdCache;
  }

  /**
   * Generate unique device ID based on hardware characteristics
   */
  private async generateDeviceId(): Promise<string> {
    const components: string[] = [];

    try {
      // Get machine ID (persistent across reboots)
      const machId = await machineId();
      components.push(machId);
    } catch (error) {
      console.warn('Machine ID not available:', error);
    }

    // Get network interfaces (MAC addresses)
    const networkInterfaces = os.networkInterfaces();
    const macAddresses = Object.values(networkInterfaces)
      .flat()
      .filter(iface => iface && !iface.internal && iface.mac !== '00:00:00:00:00:00')
      .map(iface => iface!.mac)
      .sort();
    
    if (macAddresses.length > 0) {
      components.push(macAddresses[0]); // Use primary MAC
    }

    // Get CPU information
    try {
      const cpuInfo = await si.cpu();
      components.push(cpuInfo.manufacturer + cpuInfo.brand);
    } catch (error) {
      console.warn('CPU info not available:', error);
    }

    // Get system UUID if available
    try {
      const systemInfo = await si.system();
      if (systemInfo.uuid) {
        components.push(systemInfo.uuid);
      }
    } catch (error) {
      console.warn('System UUID not available:', error);
    }

    // Combine all components and hash
    const combined = components.join('|');
    const hash = crypto.createHash('sha256').update(combined).digest('hex');
    
    // Format as UUID-like string
    return `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;
  }

  /**
   * Get comprehensive device information
   */
  async getDeviceInfo(): Promise<DeviceInfo> {
    if (this.deviceInfoCache) {
      return this.deviceInfoCache;
    }

    const deviceId = await this.getDeviceId();
    const hostname = os.hostname();
    const platform = os.platform();
    const architecture = os.arch();
    const osVersion = os.release();
    const totalMemory = os.totalmem();

    // Get network interfaces
    const networkInterfaces = os.networkInterfaces();
    const macAddresses = Object.values(networkInterfaces)
      .flat()
      .filter(iface => iface && !iface.internal)
      .map(iface => iface!.mac);

    // Get CPU model
    let cpuModel = 'Unknown';
    try {
      const cpuInfo = await si.cpu();
      cpuModel = `${cpuInfo.manufacturer} ${cpuInfo.brand}`;
    } catch (error) {
      cpuModel = os.cpus()[0]?.model || 'Unknown';
    }

    // Generate fingerprint (hash of key properties)
    const fingerprintData = `${deviceId}|${hostname}|${platform}|${cpuModel}`;
    const fingerprint = crypto.createHash('sha256').update(fingerprintData).digest('hex');

    this.deviceInfoCache = {
      deviceId,
      hostname,
      platform,
      architecture,
      osVersion,
      cpuModel,
      totalMemory,
      macAddresses,
      timestamp: Date.now(),
      fingerprint
    };

    return this.deviceInfoCache;
  }

  /**
   * Verify if device ID matches the current hardware
   */
  async verifyDeviceId(deviceId: string): Promise<boolean> {
    const currentDeviceId = await this.getDeviceId();
    return currentDeviceId === deviceId;
  }

  /**
   * Reset cached device ID (force regeneration)
   */
  resetCache(): void {
    this.deviceIdCache = null;
    this.deviceInfoCache = null;
    if (fs.existsSync(this.cacheFilePath)) {
      fs.unlinkSync(this.cacheFilePath);
    }
  }

  /**
   * Export device information to JSON
   */
  async exportDeviceInfo(filePath: string): Promise<void> {
    const deviceInfo = await this.getDeviceInfo();
    fs.writeFileSync(filePath, JSON.stringify(deviceInfo, null, 2), 'utf-8');
  }

  /**
   * Get device ID synchronously (from cache only)
   */
  getDeviceIdSync(): string | null {
    if (this.deviceIdCache) {
      return this.deviceIdCache;
    }

    if (fs.existsSync(this.cacheFilePath)) {
      try {
        const cached = JSON.parse(fs.readFileSync(this.cacheFilePath, 'utf-8'));
        return cached.deviceId;
      } catch (error) {
        return null;
      }
    }

    return null;
  }
}

// Singleton instance
let deviceIdentifierInstance: DeviceIdentifier | null = null;

/**
 * Get singleton instance of DeviceIdentifier
 */
export function getDeviceIdentifier(): DeviceIdentifier {
  if (!deviceIdentifierInstance) {
    deviceIdentifierInstance = new DeviceIdentifier();
  }
  return deviceIdentifierInstance;
}
