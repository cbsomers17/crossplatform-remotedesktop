// Renderer process
const rdpAPI = (window as any).rdpAPI;

let currentConnectionId: string | null = null;
let connections: Map<string, any> = new Map();

/**
 * Initialize the application
 */
async function init() {
    // Get device info and display
    const deviceInfo = await rdpAPI.getDeviceInfo();
    const deviceIdEl = document.getElementById('deviceId');
    if (deviceIdEl) {
        deviceIdEl.textContent = `Device: ${deviceInfo.deviceId.substring(0, 8)}...`;
    }

    // Save device to cloud
    try {
        await rdpAPI.cloudSaveDevice(deviceInfo);
    } catch (error) {
        console.warn('Failed to save device to cloud:', error);
    }

    // Load existing connections
    await loadConnections();

    // Update statistics
    await updateStatistics();

    // Setup event listeners
    setupEventListeners();

    // Setup menu event listeners
    rdpAPI.onNewConnection(() => {
        showConnectionDialog();
    });

    rdpAPI.onOpenSettings(() => {
        showSettingsDialog();
    });

    rdpAPI.onConnect(() => {
        if (currentConnectionId) {
            connectToHost(currentConnectionId);
        }
    });

    rdpAPI.onDisconnect(() => {
        if (currentConnectionId) {
            disconnectFromHost(currentConnectionId);
        }
    });
}

/**
 * Setup event listeners
 */
function setupEventListeners() {
    // New connection button
    const newConnectionBtn = document.getElementById('newConnectionBtn');
    newConnectionBtn?.addEventListener('click', () => {
        showConnectionDialog();
    });

    const welcomeNewConnectionBtn = document.getElementById('welcomeNewConnectionBtn');
    welcomeNewConnectionBtn?.addEventListener('click', () => {
        showConnectionDialog();
    });

    // Settings button
    const settingsBtn = document.getElementById('settingsBtn');
    settingsBtn?.addEventListener('click', () => {
        showSettingsDialog();
    });

    // Connection dialog
    const connectionDialog = document.getElementById('connectionDialog') as HTMLDialogElement;
    const closeDialogBtn = document.getElementById('closeDialogBtn');
    closeDialogBtn?.addEventListener('click', () => {
        connectionDialog?.close();
    });

    const cancelBtn = document.getElementById('cancelBtn');
    cancelBtn?.addEventListener('click', () => {
        connectionDialog?.close();
    });

    const connectionForm = document.getElementById('connectionForm') as HTMLFormElement;
    connectionForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        await handleCreateConnection();
    });

    // Settings dialog
    const settingsDialog = document.getElementById('settingsDialog') as HTMLDialogElement;
    const closeSettingsBtn = document.getElementById('closeSettingsBtn');
    closeSettingsBtn?.addEventListener('click', () => {
        settingsDialog?.close();
    });

    const saveSettingsBtn = document.getElementById('saveSettingsBtn');
    saveSettingsBtn?.addEventListener('click', () => {
        handleSaveSettings();
    });

    // Canvas mouse events
    const canvas = document.getElementById('rdpCanvas') as HTMLCanvasElement;
    if (canvas) {
        canvas.addEventListener('mousemove', handleMouseMove);
        canvas.addEventListener('mousedown', handleMouseDown);
        canvas.addEventListener('mouseup', handleMouseUp);
        canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    // Keyboard events
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);
}

/**
 * Show connection dialog
 */
function showConnectionDialog() {
    const dialog = document.getElementById('connectionDialog') as HTMLDialogElement;
    dialog?.showModal();
}

/**
 * Show settings dialog
 */
function showSettingsDialog() {
    const dialog = document.getElementById('settingsDialog') as HTMLDialogElement;
    dialog?.showModal();
}

/**
 * Handle create connection
 */
async function handleCreateConnection() {
    const hostInput = document.getElementById('hostInput') as HTMLInputElement;
    const portInput = document.getElementById('portInput') as HTMLInputElement;
    const usernameInput = document.getElementById('usernameInput') as HTMLInputElement;
    const passwordInput = document.getElementById('passwordInput') as HTMLInputElement;
    const domainInput = document.getElementById('domainInput') as HTMLInputElement;
    const autoConnectCheck = document.getElementById('autoConnectCheck') as HTMLInputElement;

    const config = {
        host: hostInput.value,
        port: parseInt(portInput.value),
        username: usernameInput.value,
        password: passwordInput.value,
        domain: domainInput.value,
        autoConnect: autoConnectCheck.checked
    };

    try {
        const connectionId = await rdpAPI.createConnection(config);
        currentConnectionId = connectionId;

        // Close dialog
        const dialog = document.getElementById('connectionDialog') as HTMLDialogElement;
        dialog?.close();

        // Reload connections
        await loadConnections();

        // Update UI
        showCanvas();
        updateConnectionStatus('connected');
        updateStatusText(`Connected to ${config.host}:${config.port}`);

    } catch (error: any) {
        alert(`Failed to create connection: ${error.message}`);
    }
}

/**
 * Handle save settings
 */
function handleSaveSettings() {
    // Save settings (implement localStorage or config file)
    const dialog = document.getElementById('settingsDialog') as HTMLDialogElement;
    dialog?.close();
    alert('Settings saved!');
}

/**
 * Load connections
 */
async function loadConnections() {
    const connectionsList = document.getElementById('connectionsList');
    if (!connectionsList) return;

    const connectionsData = await rdpAPI.getConnections();
    connectionsList.innerHTML = '';

    connectionsData.forEach((conn: any) => {
        connections.set(conn.id, conn);

        const item = document.createElement('div');
        item.className = 'connection-item';
        if (conn.id === currentConnectionId) {
            item.classList.add('active');
        }

        item.innerHTML = `
            <div class="connection-host">${conn.info.host}:${conn.info.port}</div>
            <div class="connection-status-badge ${conn.info.connected ? 'connected' : ''}">
                ${conn.info.state}
            </div>
        `;

        item.addEventListener('click', () => {
            currentConnectionId = conn.id;
            connectToHost(conn.id);
        });

        connectionsList.appendChild(item);
    });
}

/**
 * Connect to host
 */
async function connectToHost(connectionId: string) {
    try {
        await rdpAPI.connect(connectionId);
        showCanvas();
        updateConnectionStatus('connected');
    } catch (error: any) {
        alert(`Failed to connect: ${error.message}`);
    }
}

/**
 * Disconnect from host
 */
function disconnectFromHost(connectionId: string) {
    rdpAPI.disconnect(connectionId);
    updateConnectionStatus('disconnected');
    updateStatusText('Disconnected');
}

/**
 * Update statistics
 */
async function updateStatistics() {
    const stats = await rdpAPI.getStatistics();
    
    const activeStat = document.getElementById('activeStat');
    const totalStat = document.getElementById('totalStat');
    
    if (activeStat) activeStat.textContent = stats.activeConnections || '0';
    if (totalStat) totalStat.textContent = stats.totalConnections || '0';
}

/**
 * Show canvas
 */
function showCanvas() {
    const welcomeScreen = document.getElementById('welcomeScreen');
    const canvas = document.getElementById('rdpCanvas');
    
    if (welcomeScreen) welcomeScreen.style.display = 'none';
    if (canvas) canvas.style.display = 'block';
}

/**
 * Update connection status
 */
function updateConnectionStatus(status: string) {
    const statusEl = document.getElementById('connectionStatus');
    if (statusEl) {
        statusEl.textContent = status.charAt(0).toUpperCase() + status.slice(1);
        statusEl.className = `connection-status ${status}`;
    }
}

/**
 * Update status text
 */
function updateStatusText(text: string) {
    const statusText = document.getElementById('statusText');
    if (statusText) {
        statusText.textContent = text;
    }
}

/**
 * Handle mouse move
 */
function handleMouseMove(e: MouseEvent) {
    if (!currentConnectionId) return;
    
    const canvas = e.target as HTMLCanvasElement;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    rdpAPI.sendMouseEvent({
        connectionId: currentConnectionId,
        x: Math.floor(x),
        y: Math.floor(y),
        button: 0,
        pressed: false
    });
}

/**
 * Handle mouse down
 */
function handleMouseDown(e: MouseEvent) {
    if (!currentConnectionId) return;
    
    const canvas = e.target as HTMLCanvasElement;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    rdpAPI.sendMouseEvent({
        connectionId: currentConnectionId,
        x: Math.floor(x),
        y: Math.floor(y),
        button: e.button,
        pressed: true
    });
}

/**
 * Handle mouse up
 */
function handleMouseUp(e: MouseEvent) {
    if (!currentConnectionId) return;
    
    const canvas = e.target as HTMLCanvasElement;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    rdpAPI.sendMouseEvent({
        connectionId: currentConnectionId,
        x: Math.floor(x),
        y: Math.floor(y),
        button: e.button,
        pressed: false
    });
}

/**
 * Handle key down
 */
function handleKeyDown(e: KeyboardEvent) {
    if (!currentConnectionId) return;
    
    rdpAPI.sendKeyboardEvent({
        connectionId: currentConnectionId,
        key: e.keyCode,
        pressed: true
    });
}

/**
 * Handle key up
 */
function handleKeyUp(e: KeyboardEvent) {
    if (!currentConnectionId) return;
    
    rdpAPI.sendKeyboardEvent({
        connectionId: currentConnectionId,
        key: e.keyCode,
        pressed: false
    });
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', init);
