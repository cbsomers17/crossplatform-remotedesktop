import { contextBridge, ipcRenderer } from 'electron';

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('rdpAPI', {
  // Device
  getDeviceInfo: () => ipcRenderer.invoke('get-device-info'),

  // Connections
  createConnection: (config: any) => ipcRenderer.invoke('create-connection', config),
  connect: (connectionId: string) => ipcRenderer.invoke('connect', connectionId),
  disconnect: (connectionId: string) => ipcRenderer.invoke('disconnect', connectionId),
  getConnections: () => ipcRenderer.invoke('get-connections'),
  getSessions: () => ipcRenderer.invoke('get-sessions'),

  // Input events
  sendMouseEvent: (data: any) => ipcRenderer.invoke('send-mouse-event', data),
  sendKeyboardEvent: (data: any) => ipcRenderer.invoke('send-keyboard-event', data),

  // Cloud storage
  cloudSaveDevice: (deviceInfo: any) => ipcRenderer.invoke('cloud-save-device', deviceInfo),
  cloudLoadDevices: () => ipcRenderer.invoke('cloud-load-devices'),
  cloudSaveSession: (sessionInfo: any) => ipcRenderer.invoke('cloud-save-session', sessionInfo),

  // Statistics
  getStatistics: () => ipcRenderer.invoke('get-statistics'),

  // Event listeners
  onNewConnection: (callback: () => void) => {
    ipcRenderer.on('new-connection', callback);
  },
  onConnect: (callback: () => void) => {
    ipcRenderer.on('connect', callback);
  },
  onDisconnect: (callback: () => void) => {
    ipcRenderer.on('disconnect', callback);
  },
  onOpenSettings: (callback: () => void) => {
    ipcRenderer.on('open-settings', callback);
  },
  onShowAbout: (callback: () => void) => {
    ipcRenderer.on('show-about', callback);
  }
});
