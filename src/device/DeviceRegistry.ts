import { DeviceInfo } from './DeviceIdentifier';

/**
 * Device registry entry
 */
export interface DeviceRegistryEntry extends DeviceInfo {
  registeredAt: number;
  lastSeen: number;
  connectionCount: number;
  status: 'active' | 'inactive' | 'blocked';
  metadata?: Record<string, any>;
}

/**
 * Device Registry Manager
 * Manages device registration and tracking
 */
export class DeviceRegistry {
  private devices: Map<string, DeviceRegistryEntry>;

  constructor() {
    this.devices = new Map();
  }

  /**
   * Register a new device or update existing
   */
  registerDevice(deviceInfo: DeviceInfo): DeviceRegistryEntry {
    const existing = this.devices.get(deviceInfo.deviceId);
    
    if (existing) {
      // Update existing device
      existing.lastSeen = Date.now();
      existing.connectionCount++;
      existing.hostname = deviceInfo.hostname;
      existing.osVersion = deviceInfo.osVersion;
      existing.fingerprint = deviceInfo.fingerprint;
      return existing;
    }

    // Create new registry entry
    const entry: DeviceRegistryEntry = {
      ...deviceInfo,
      registeredAt: Date.now(),
      lastSeen: Date.now(),
      connectionCount: 1,
      status: 'active'
    };

    this.devices.set(deviceInfo.deviceId, entry);
    return entry;
  }

  /**
   * Get device by ID
   */
  getDevice(deviceId: string): DeviceRegistryEntry | undefined {
    return this.devices.get(deviceId);
  }

  /**
   * Get all devices
   */
  getAllDevices(): DeviceRegistryEntry[] {
    return Array.from(this.devices.values());
  }

  /**
   * Get active devices (seen within last 30 days)
   */
  getActiveDevices(): DeviceRegistryEntry[] {
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    return this.getAllDevices().filter(device => 
      device.lastSeen > thirtyDaysAgo && device.status === 'active'
    );
  }

  /**
   * Update device status
   */
  updateDeviceStatus(deviceId: string, status: 'active' | 'inactive' | 'blocked'): boolean {
    const device = this.devices.get(deviceId);
    if (device) {
      device.status = status;
      return true;
    }
    return false;
  }

  /**
   * Update device metadata
   */
  updateDeviceMetadata(deviceId: string, metadata: Record<string, any>): boolean {
    const device = this.devices.get(deviceId);
    if (device) {
      device.metadata = { ...device.metadata, ...metadata };
      return true;
    }
    return false;
  }

  /**
   * Remove device from registry
   */
  removeDevice(deviceId: string): boolean {
    return this.devices.delete(deviceId);
  }

  /**
   * Check if device exists
   */
  hasDevice(deviceId: string): boolean {
    return this.devices.has(deviceId);
  }

  /**
   * Get devices by hostname
   */
  getDevicesByHostname(hostname: string): DeviceRegistryEntry[] {
    return this.getAllDevices().filter(device => 
      device.hostname.toLowerCase() === hostname.toLowerCase()
    );
  }

  /**
   * Get devices by platform
   */
  getDevicesByPlatform(platform: string): DeviceRegistryEntry[] {
    return this.getAllDevices().filter(device => 
      device.platform === platform
    );
  }

  /**
   * Export registry to JSON
   */
  toJSON(): any {
    return {
      devices: Array.from(this.devices.entries()).map(([id, device]) => ({
        id,
        ...device
      })),
      count: this.devices.size,
      exportedAt: Date.now()
    };
  }

  /**
   * Import registry from JSON
   */
  fromJSON(data: any): void {
    if (data.devices && Array.isArray(data.devices)) {
      this.devices.clear();
      data.devices.forEach((device: any) => {
        const { id, ...deviceData } = device;
        this.devices.set(id, deviceData);
      });
    }
  }

  /**
   * Clear all devices
   */
  clear(): void {
    this.devices.clear();
  }

  /**
   * Get statistics
   */
  getStatistics(): {
    total: number;
    active: number;
    inactive: number;
    blocked: number;
    platforms: Record<string, number>;
  } {
    const devices = this.getAllDevices();
    const stats = {
      total: devices.length,
      active: 0,
      inactive: 0,
      blocked: 0,
      platforms: {} as Record<string, number>
    };

    devices.forEach(device => {
      // Count by status
      if (device.status === 'active') stats.active++;
      else if (device.status === 'inactive') stats.inactive++;
      else if (device.status === 'blocked') stats.blocked++;

      // Count by platform
      stats.platforms[device.platform] = (stats.platforms[device.platform] || 0) + 1;
    });

    return stats;
  }
}
