/**
 * Example: Basic RDP Client Usage
 */

import { getDeviceIdentifier, ConnectionManager, RDPConfig } from '../src';

async function main() {
  // Get device identifier
  const deviceIdentifier = getDeviceIdentifier();
  const deviceId = await deviceIdentifier.getDeviceId();
  const deviceInfo = await deviceIdentifier.getDeviceInfo();
  
  console.log('Device Information:');
  console.log(`  Device ID: ${deviceId}`);
  console.log(`  Hostname: ${deviceInfo.hostname}`);
  console.log(`  Platform: ${deviceInfo.platform}`);
  console.log(`  Architecture: ${deviceInfo.architecture}`);
  console.log();

  // Create connection manager
  const connectionManager = new ConnectionManager(deviceId);

  // Setup event handlers
  connectionManager.on('connecting', (data) => {
    console.log(`Connecting to ${data.config.host}:${data.config.port}...`);
  });

  connectionManager.on('connected', () => {
    console.log('Connected!');
  });

  connectionManager.on('ready', () => {
    console.log('Connection ready for use');
  });

  connectionManager.on('error', (data) => {
    console.error('Connection error:', data.error);
  });

  connectionManager.on('closed', () => {
    console.log('Connection closed');
  });

  // Create RDP connection
  const config: RDPConfig = {
    host: '192.168.1.100', // Replace with your RDP host
    port: 3389,
    username: 'administrator', // Replace with your username
    password: 'password', // Replace with your password
    domain: '', // Optional domain
    width: 1920,
    height: 1080,
    autoConnect: true
  };

  try {
    const connectionId = await connectionManager.createConnection(config);
    console.log(`Connection created with ID: ${connectionId}`);
    
    // Wait for a while to simulate session
    await new Promise(resolve => setTimeout(resolve, 5000));
    
    // Get session statistics
    const stats = connectionManager.getStatistics();
    console.log('\nSession Statistics:');
    console.log(`  Total Connections: ${stats.totalConnections}`);
    console.log(`  Active Connections: ${stats.activeConnections}`);
    console.log(`  Total Sessions: ${stats.totalSessions}`);
    console.log(`  Bytes Received: ${stats.totalBytesReceived}`);
    console.log(`  Bytes Sent: ${stats.totalBytesSent}`);
    
    // Disconnect
    connectionManager.disconnect(connectionId);
    
  } catch (error) {
    console.error('Failed to create connection:', error);
  } finally {
    connectionManager.destroy();
  }
}

main().catch(console.error);
