/**
 * Example: Cloud Storage Integration
 */

import { 
  getDeviceIdentifier, 
  ConnectionManager,
  CloudStorageManager,
  CloudStorageConfig 
} from '../src';

async function main() {
  // Get device info
  const deviceIdentifier = getDeviceIdentifier();
  const deviceId = await deviceIdentifier.getDeviceId();
  const deviceInfo = await deviceIdentifier.getDeviceInfo();
  
  console.log(`Device ID: ${deviceId}`);
  
  // Initialize cloud storage (Azure example)
  const cloudConfig: CloudStorageConfig = {
    provider: 'azure',
    config: {
      accountName: 'your-storage-account',
      containerName: 'rdp-devices',
      sasToken: 'your-sas-token'
    }
  };
  
  const cloudStorage = new CloudStorageManager(deviceId);
  
  try {
    // Initialize cloud storage
    await cloudStorage.initialize(cloudConfig);
    console.log('Cloud storage initialized');
    
    // Save device information
    await cloudStorage.saveDevice(deviceInfo);
    console.log('Device information saved to cloud');
    
    // Load all devices
    const devices = await cloudStorage.loadDevices();
    console.log(`\nFound ${devices.length} devices in cloud:`);
    devices.forEach(device => {
      console.log(`  - ${device.hostname} (${device.deviceId.substring(0, 8)}...)`);
    });
    
    // Create connection manager
    const connectionManager = new ConnectionManager(deviceId);
    
    // Setup session tracking
    connectionManager.on('sessionStart', async (data) => {
      console.log(`Session started: ${data.session.sessionId}`);
    });
    
    connectionManager.on('closed', async (data) => {
      console.log(`Session closed: ${data.sessionId}`);
      
      // Save session to cloud
      const sessions = connectionManager.getAllSessions();
      const session = sessions.find(s => s.sessionId === data.sessionId);
      
      if (session) {
        await cloudStorage.saveSession(session);
        console.log('Session saved to cloud');
      }
    });
    
    // Create a test connection
    const connectionId = await connectionManager.createConnection({
      host: '192.168.1.100',
      port: 3389,
      username: 'admin',
      autoConnect: false
    });
    
    console.log(`Connection created: ${connectionId}`);
    
    // Simulate some activity
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Load sessions from cloud
    const cloudSessions = await cloudStorage.loadDeviceSessions(deviceId);
    console.log(`\nFound ${cloudSessions.length} sessions in cloud for this device`);
    
    // Cleanup
    connectionManager.destroy();
    
  } catch (error) {
    console.error('Error:', error);
  }
}

main().catch(console.error);
