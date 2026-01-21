import { app, BrowserWindow, ipcMain, Menu } from 'electron';
import * as path from 'path';
import { getDeviceIdentifier } from './device';
import { ConnectionManager } from './rdp';
import { CloudStorageManager } from './cloud';

let mainWindow: BrowserWindow | null = null;
let connectionManager: ConnectionManager | null = null;
let cloudStorage: CloudStorageManager | null = null;
let deviceId: string | null = null;

/**
 * Create main application window
 */
async function createMainWindow(): Promise<void> {
  // Get device ID
  const deviceIdentifier = getDeviceIdentifier();
  deviceId = await deviceIdentifier.getDeviceId();
  
  // Initialize connection manager
  connectionManager = new ConnectionManager(deviceId);
  
  // Initialize cloud storage
  cloudStorage = new CloudStorageManager(deviceId);
  
  // Create browser window
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    title: 'CrossPlatform RDP Client',
    icon: path.join(__dirname, '../assets/icon.png')
  });

  // Load the viewer HTML
  mainWindow.loadFile(path.join(__dirname, '../viewer/index.html'));

  // Open DevTools in development
  if (process.env.NODE_ENV === 'development') {
    mainWindow.webContents.openDevTools();
  }

  // Handle window close
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Create application menu
  createMenu();
}

/**
 * Create application menu
 */
function createMenu(): void {
  const template: any[] = [
    {
      label: 'File',
      submenu: [
        {
          label: 'New Connection',
          accelerator: 'CmdOrCtrl+N',
          click: () => {
            mainWindow?.webContents.send('new-connection');
          }
        },
        { type: 'separator' },
        {
          label: 'Settings',
          accelerator: 'CmdOrCtrl+,',
          click: () => {
            mainWindow?.webContents.send('open-settings');
          }
        },
        { type: 'separator' },
        {
          label: 'Exit',
          accelerator: 'CmdOrCtrl+Q',
          click: () => {
            app.quit();
          }
        }
      ]
    },
    {
      label: 'Connection',
      submenu: [
        {
          label: 'Connect',
          accelerator: 'CmdOrCtrl+K',
          click: () => {
            mainWindow?.webContents.send('connect');
          }
        },
        {
          label: 'Disconnect',
          accelerator: 'CmdOrCtrl+D',
          click: () => {
            mainWindow?.webContents.send('disconnect');
          }
        },
        { type: 'separator' },
        {
          label: 'Full Screen',
          accelerator: 'F11',
          click: () => {
            if (mainWindow) {
              mainWindow.setFullScreen(!mainWindow.isFullScreen());
            }
          }
        }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About',
          click: () => {
            mainWindow?.webContents.send('show-about');
          }
        },
        {
          label: 'Documentation',
          click: () => {
            require('electron').shell.openExternal('https://github.com/yourusername/rdp-client');
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

/**
 * Setup IPC handlers
 */
function setupIPC(): void {
  // Get device info
  ipcMain.handle('get-device-info', async () => {
    const deviceIdentifier = getDeviceIdentifier();
    return await deviceIdentifier.getDeviceInfo();
  });

  // Create connection
  ipcMain.handle('create-connection', async (event, config) => {
    if (!connectionManager) {
      throw new Error('Connection manager not initialized');
    }
    return await connectionManager.createConnection(config);
  });

  // Connect
  ipcMain.handle('connect', async (event, connectionId) => {
    if (!connectionManager) {
      throw new Error('Connection manager not initialized');
    }
    await connectionManager.connect(connectionId);
  });

  // Disconnect
  ipcMain.handle('disconnect', async (event, connectionId) => {
    if (!connectionManager) {
      throw new Error('Connection manager not initialized');
    }
    connectionManager.disconnect(connectionId);
  });

  // Get connections
  ipcMain.handle('get-connections', async () => {
    if (!connectionManager) {
      return [];
    }
    const connections = connectionManager.getAllConnections();
    return Array.from(connections.entries()).map(([id, client]) => ({
      id,
      info: client.getConnectionInfo()
    }));
  });

  // Get sessions
  ipcMain.handle('get-sessions', async () => {
    if (!connectionManager) {
      return [];
    }
    return connectionManager.getAllSessions();
  });

  // Send mouse event
  ipcMain.handle('send-mouse-event', async (event, data) => {
    if (!connectionManager) return;
    const client = connectionManager.getConnection(data.connectionId);
    if (client) {
      client.sendMouseEvent(data.x, data.y, data.button, data.pressed);
    }
  });

  // Send keyboard event
  ipcMain.handle('send-keyboard-event', async (event, data) => {
    if (!connectionManager) return;
    const client = connectionManager.getConnection(data.connectionId);
    if (client) {
      client.sendKeyboardEvent(data.key, data.pressed);
    }
  });

  // Cloud storage - save device
  ipcMain.handle('cloud-save-device', async (event, deviceInfo) => {
    if (!cloudStorage) {
      throw new Error('Cloud storage not initialized');
    }
    await cloudStorage.saveDevice(deviceInfo);
  });

  // Cloud storage - load devices
  ipcMain.handle('cloud-load-devices', async () => {
    if (!cloudStorage) {
      throw new Error('Cloud storage not initialized');
    }
    return await cloudStorage.loadDevices();
  });

  // Cloud storage - save session
  ipcMain.handle('cloud-save-session', async (event, sessionInfo) => {
    if (!cloudStorage) {
      throw new Error('Cloud storage not initialized');
    }
    await cloudStorage.saveSession(sessionInfo);
  });

  // Get statistics
  ipcMain.handle('get-statistics', async () => {
    if (!connectionManager) {
      return {};
    }
    return connectionManager.getStatistics();
  });
}

/**
 * App ready handler
 */
app.on('ready', async () => {
  setupIPC();
  await createMainWindow();
});

/**
 * Activate handler (macOS)
 */
app.on('activate', async () => {
  if (mainWindow === null) {
    await createMainWindow();
  }
});

/**
 * Window all closed handler
 */
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

/**
 * Before quit handler
 */
app.on('before-quit', () => {
  if (connectionManager) {
    connectionManager.destroy();
  }
});

/**
 * Handle uncaught exceptions
 */
process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled rejection at:', promise, 'reason:', reason);
});
