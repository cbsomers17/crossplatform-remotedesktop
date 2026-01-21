# Cross-Platform RDP Client

A comprehensive Remote Desktop Protocol (RDP) client with unique device identification and cloud storage integration.

## Features

- **Cross-Platform Support**: Works on Windows, macOS, and Linux
- **Unique Device Identification**: Each client device is uniquely identified using hardware fingerprinting
- **Cloud Storage Integration**: Seamlessly sync device registry, connection profiles, and session data
- **Secure Connections**: End-to-end encryption for all remote desktop sessions
- **Modern UI**: Built with Electron for a native app experience
- **Multi-Protocol Support**: RDP, VNC, and other remote desktop protocols

## Architecture

### Core Components

1. **Device Identification Module** (`src/device`)
   - Hardware-based unique ID generation
   - Cross-platform compatibility
   - Persistent device registry

2. **RDP Client Core** (`src/rdp`)
   - Protocol implementation
   - Connection management
   - Session handling

3. **Cloud Storage Integration** (`src/cloud`)
   - Azure Blob Storage support
   - AWS S3 support
   - Device registry synchronization

4. **Remote Viewer** (`src/viewer`)
   - Electron-based GUI
   - Session rendering
   - User interaction handling

5. **Security Layer** (`src/security`)
   - Authentication
   - Encryption
   - Access control

## Installation

```bash
# Install dependencies
npm install

# Build the application
npm run build

# Start in development mode
npm run dev

# Build for production
npm run build:win   # Windows
npm run build:mac   # macOS
npm run build:linux # Linux
```

## Configuration

Create a `config.json` file in the application directory:

```json
{
  "cloudProvider": "azure",
  "azure": {
    "storageAccount": "your-storage-account",
    "containerName": "rdp-devices",
    "sasToken": "your-sas-token"
  },
  "security": {
    "encryptionEnabled": true,
    "requireAuth": true
  }
}
```

## Usage

1. Launch the application
2. Device ID is automatically generated on first run
3. Configure cloud storage credentials
4. Add remote desktop connections
5. Connect to remote hosts

## Device Identification

Each device generates a unique identifier based on:
- Machine ID (MAC address, CPU ID, motherboard serial)
- Operating system information
- Hardware configuration hash

This ensures consistent identification across sessions while maintaining privacy.

## Cloud Storage

Device information and connection profiles are stored in the cloud:
- Device registry (device ID, hostname, OS, last seen)
- Connection profiles (host, port, credentials)
- Session logs (connection history, duration)

## Security

- All credentials are encrypted before storage
- Connections use TLS/SSL encryption
- Device IDs are hashed for privacy
- Optional two-factor authentication

## License

MIT License - See LICENSE file for details

## Contributing

Contributions are welcome! Please submit pull requests or open issues.
