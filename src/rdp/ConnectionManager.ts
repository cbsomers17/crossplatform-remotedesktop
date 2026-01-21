import { EventEmitter } from 'events';
import { RDPClient, RDPConfig, ConnectionState } from './RDPClient';

/**
 * Session information
 */
export interface SessionInfo {
  sessionId: string;
  deviceId: string;
  host: string;
  port: number;
  username?: string;
  startTime: number;
  endTime?: number;
  duration?: number;
  status: 'active' | 'closed' | 'failed';
  bytesReceived: number;
  bytesSent: number;
}

/**
 * Connection Manager
 * Manages multiple RDP connections and sessions
 */
export class ConnectionManager extends EventEmitter {
  private connections: Map<string, RDPClient>;
  private sessions: Map<string, SessionInfo>;
  private deviceId: string;

  constructor(deviceId: string) {
    super();
    this.deviceId = deviceId;
    this.connections = new Map();
    this.sessions = new Map();
  }

  /**
   * Create a new connection
   */
  async createConnection(config: RDPConfig, connectionId?: string): Promise<string> {
    const id = connectionId || this.generateConnectionId();
    
    if (this.connections.has(id)) {
      throw new Error(`Connection ${id} already exists`);
    }

    const client = new RDPClient(config);
    
    // Set up event handlers
    this.setupClientEvents(client, id, config);
    
    // Store connection
    this.connections.set(id, client);
    
    // Auto-connect if configured
    if (config.autoConnect) {
      await client.connect();
    }
    
    return id;
  }

  /**
   * Connect to a host
   */
  async connect(connectionId: string): Promise<void> {
    const client = this.connections.get(connectionId);
    if (!client) {
      throw new Error(`Connection ${connectionId} not found`);
    }
    
    await client.connect();
  }

  /**
   * Disconnect from a host
   */
  disconnect(connectionId: string): void {
    const client = this.connections.get(connectionId);
    if (client) {
      client.disconnect();
    }
  }

  /**
   * Disconnect all connections
   */
  disconnectAll(): void {
    this.connections.forEach(client => client.disconnect());
  }

  /**
   * Remove a connection
   */
  removeConnection(connectionId: string): boolean {
    const client = this.connections.get(connectionId);
    if (client) {
      client.disconnect();
      this.connections.delete(connectionId);
      return true;
    }
    return false;
  }

  /**
   * Get connection by ID
   */
  getConnection(connectionId: string): RDPClient | undefined {
    return this.connections.get(connectionId);
  }

  /**
   * Get all connections
   */
  getAllConnections(): Map<string, RDPClient> {
    return new Map(this.connections);
  }

  /**
   * Get active connections
   */
  getActiveConnections(): Map<string, RDPClient> {
    const active = new Map<string, RDPClient>();
    this.connections.forEach((client, id) => {
      if (client.isConnected()) {
        active.set(id, client);
      }
    });
    return active;
  }

  /**
   * Get session by ID
   */
  getSession(sessionId: string): SessionInfo | undefined {
    return this.sessions.get(sessionId);
  }

  /**
   * Get all sessions
   */
  getAllSessions(): SessionInfo[] {
    return Array.from(this.sessions.values());
  }

  /**
   * Get active sessions
   */
  getActiveSessions(): SessionInfo[] {
    return this.getAllSessions().filter(session => session.status === 'active');
  }

  /**
   * Get session history
   */
  getSessionHistory(limit?: number): SessionInfo[] {
    const sessions = this.getAllSessions()
      .sort((a, b) => b.startTime - a.startTime);
    
    return limit ? sessions.slice(0, limit) : sessions;
  }

  /**
   * Setup event handlers for RDP client
   */
  private setupClientEvents(client: RDPClient, connectionId: string, config: RDPConfig): void {
    client.on('connecting', () => {
      this.emit('connecting', { connectionId, config });
    });

    client.on('connected', () => {
      this.emit('connected', { connectionId });
    });

    client.on('sessionStart', (data: { sessionId: string }) => {
      // Create session record
      const session: SessionInfo = {
        sessionId: data.sessionId,
        deviceId: this.deviceId,
        host: config.host,
        port: config.port,
        username: config.username,
        startTime: Date.now(),
        status: 'active',
        bytesReceived: 0,
        bytesSent: 0
      };
      
      this.sessions.set(data.sessionId, session);
      this.emit('sessionStart', { connectionId, session });
    });

    client.on('ready', () => {
      this.emit('ready', { connectionId });
    });

    client.on('data', (data: Buffer) => {
      this.emit('data', { connectionId, data });
      
      // Update session statistics
      const info = client.getConnectionInfo();
      const session = this.sessions.get(info.sessionId);
      if (session) {
        session.bytesReceived += data.length;
      }
    });

    client.on('bitmap', (bitmap: any) => {
      this.emit('bitmap', { connectionId, bitmap });
    });

    client.on('closed', (data: { sessionId: string }) => {
      // Update session record
      const session = this.sessions.get(data.sessionId);
      if (session) {
        session.endTime = Date.now();
        session.duration = session.endTime - session.startTime;
        session.status = 'closed';
      }
      
      this.emit('closed', { connectionId, sessionId: data.sessionId });
    });

    client.on('error', (error: Error) => {
      this.emit('error', { connectionId, error });
      
      // Mark session as failed
      const info = client.getConnectionInfo();
      const session = this.sessions.get(info.sessionId);
      if (session) {
        session.status = 'failed';
        session.endTime = Date.now();
      }
    });

    client.on('stateChange', (state: { from: ConnectionState; to: ConnectionState }) => {
      this.emit('stateChange', { connectionId, ...state });
    });
  }

  /**
   * Generate unique connection ID
   */
  private generateConnectionId(): string {
    return `conn-${Date.now()}-${Math.random().toString(36).substring(7)}`;
  }

  /**
   * Get statistics
   */
  getStatistics(): {
    totalConnections: number;
    activeConnections: number;
    totalSessions: number;
    activeSessions: number;
    totalBytesReceived: number;
    totalBytesSent: number;
  } {
    const sessions = this.getAllSessions();
    
    return {
      totalConnections: this.connections.size,
      activeConnections: this.getActiveConnections().size,
      totalSessions: sessions.length,
      activeSessions: this.getActiveSessions().length,
      totalBytesReceived: sessions.reduce((sum, s) => sum + s.bytesReceived, 0),
      totalBytesSent: sessions.reduce((sum, s) => sum + s.bytesSent, 0)
    };
  }

  /**
   * Export sessions to JSON
   */
  exportSessions(): any {
    return {
      deviceId: this.deviceId,
      sessions: this.getAllSessions(),
      statistics: this.getStatistics(),
      exportedAt: Date.now()
    };
  }

  /**
   * Clear session history
   */
  clearSessions(): void {
    this.sessions.clear();
  }

  /**
   * Cleanup and destroy all connections
   */
  destroy(): void {
    this.disconnectAll();
    this.connections.clear();
    this.sessions.clear();
    this.removeAllListeners();
  }
}
