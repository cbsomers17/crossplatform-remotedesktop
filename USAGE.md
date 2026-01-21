# Usage Guide

## Installation

1. **Install Dependencies**
   ```bash
   cd "c:\Code\CrossPlatform RDP"
   npm install
   ```

2. **Build the Application**
   ```bash
   npm run build
   ```

3. **Run in Development Mode**
   ```bash
   npm run dev
   ```

## Configuration

### Cloud Storage Setup

#### Azure Blob Storage

1. Create a storage account in Azure Portal
2. Create a container (e.g., "rdp-devices")
3. Generate SAS token or use connection string
4. Update config:

```json
{
  "cloudStorage": {
    "provider": "azure",
    "config": {
      "accountName": "your-storage-account",
      "containerName": "rdp-devices",
      "sasToken": "your-sas-token"
    }
  }
}
```

#### AWS S3

1. Create S3 bucket
2. Configure IAM credentials
3. Update config:

```json
{
  "cloudStorage": {
    "provider": "aws",
    "config": {
      "region": "us-east-1",
      "bucketName": "rdp-devices",
      "accessKeyId": "your-access-key",
      "secretAccessKey": "your-secret-key"
    }
  }
}
```

## Features

### Device Identification

Each device automatically generates a unique ID based on:
- Hardware fingerprint (MAC address, CPU, motherboard)
- Machine ID
- System UUID

The device ID is cached locally and persists across sessions.

### Connection Management

Create and manage multiple RDP connections:
- Click "New Connection" button
- Enter host, port, credentials
- Auto-connect option available
- Sessions are tracked and logged

### Cloud Synchronization

Device information and sessions are automatically synced to cloud storage:
- Device registry (all devices using the app)
- Session history
- Connection profiles

### Security

- All credentials are encrypted before storage
- AES-256-GCM encryption for sensitive data
- Session-based authentication
- Secure credential management

## Building for Production

### Windows
```bash
npm run build:win
```

### macOS
```bash
npm run build:mac
```

### Linux
```bash
npm run build:linux
```

Builds will be available in the `release` directory.

## Troubleshooting

### Device ID Issues
- Delete `~/.rdp-client/device-id.json` to regenerate
- Check logs in `~/.rdp-client/logs`

### Connection Problems
- Verify host and port are correct
- Check firewall settings
- Ensure RDP is enabled on remote host

### Cloud Storage Issues
- Verify credentials are correct
- Check network connectivity
- Review logs for detailed error messages

## API Usage

For programmatic usage:

```typescript
import {
  getDeviceIdentifier,
  ConnectionManager,
  CloudStorageManager,
  EncryptionManager
} from './src';

// Get device ID
const deviceIdentifier = getDeviceIdentifier();
const deviceId = await deviceIdentifier.getDeviceId();

// Create connection
const connectionManager = new ConnectionManager(deviceId);
const connId = await connectionManager.createConnection({
  host: '192.168.1.100',
  port: 3389,
  username: 'admin'
});

// Initialize cloud storage
const cloudStorage = new CloudStorageManager(deviceId);
await cloudStorage.initialize({
  provider: 'azure',
  config: { /* ... */ }
});

// Save device info
const deviceInfo = await deviceIdentifier.getDeviceInfo();
await cloudStorage.saveDevice(deviceInfo);
```

## Support

For issues and questions:
- Check the README.md
- Review logs in `~/.rdp-client/logs`
- Open an issue on GitHub
