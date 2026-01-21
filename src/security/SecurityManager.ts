import * as crypto from 'crypto';
import * as CryptoJS from 'crypto-js';

/**
 * Encryption configuration
 */
export interface EncryptionConfig {
  algorithm: string;
  keySize: number;
  iterations: number;
}

/**
 * Encryption Manager
 * Handles encryption and decryption of sensitive data
 */
export class EncryptionManager {
  private config: EncryptionConfig;
  private masterKey: string | null = null;

  constructor(config?: Partial<EncryptionConfig>) {
    this.config = {
      algorithm: 'aes-256-gcm',
      keySize: 256,
      iterations: 10000,
      ...config
    };
  }

  /**
   * Set master encryption key
   */
  setMasterKey(key: string): void {
    this.masterKey = key;
  }

  /**
   * Generate encryption key from password
   */
  deriveKey(password: string, salt: Buffer): Buffer {
    return crypto.pbkdf2Sync(
      password,
      salt,
      this.config.iterations,
      this.config.keySize / 8,
      'sha256'
    );
  }

  /**
   * Encrypt data using AES-256-GCM
   */
  encrypt(data: string, password?: string): string {
    const key = password || this.masterKey;
    if (!key) {
      throw new Error('Encryption key not set');
    }

    // Generate random salt and IV
    const salt = crypto.randomBytes(16);
    const iv = crypto.randomBytes(16);
    
    // Derive encryption key
    const derivedKey = this.deriveKey(key, salt);
    
    // Create cipher
    const cipher = crypto.createCipheriv('aes-256-gcm', derivedKey, iv);
    
    // Encrypt data
    let encrypted = cipher.update(data, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    // Get auth tag
    const authTag = cipher.getAuthTag();
    
    // Combine salt, iv, authTag, and encrypted data
    const result = Buffer.concat([
      salt,
      iv,
      authTag,
      Buffer.from(encrypted, 'hex')
    ]);
    
    return result.toString('base64');
  }

  /**
   * Decrypt data using AES-256-GCM
   */
  decrypt(encryptedData: string, password?: string): string {
    const key = password || this.masterKey;
    if (!key) {
      throw new Error('Decryption key not set');
    }

    // Parse encrypted data
    const buffer = Buffer.from(encryptedData, 'base64');
    
    const salt = buffer.slice(0, 16);
    const iv = buffer.slice(16, 32);
    const authTag = buffer.slice(32, 48);
    const encrypted = buffer.slice(48);
    
    // Derive decryption key
    const derivedKey = this.deriveKey(key, salt);
    
    // Create decipher
    const decipher = crypto.createDecipheriv('aes-256-gcm', derivedKey, iv);
    decipher.setAuthTag(authTag);
    
    // Decrypt data
    let decrypted = decipher.update(encrypted.toString('hex'), 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }

  /**
   * Encrypt object (converts to JSON first)
   */
  encryptObject(obj: any, password?: string): string {
    const json = JSON.stringify(obj);
    return this.encrypt(json, password);
  }

  /**
   * Decrypt object (parses JSON after decryption)
   */
  decryptObject(encryptedData: string, password?: string): any {
    const json = this.decrypt(encryptedData, password);
    return JSON.parse(json);
  }

  /**
   * Hash data using SHA-256
   */
  hash(data: string): string {
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  /**
   * Generate random token
   */
  generateToken(length: number = 32): string {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * Generate random salt
   */
  generateSalt(length: number = 16): string {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * Verify password hash
   */
  verifyHash(data: string, hash: string): boolean {
    const computedHash = this.hash(data);
    return computedHash === hash;
  }

  /**
   * Encrypt using CryptoJS (for compatibility)
   */
  encryptCryptoJS(data: string, password?: string): string {
    const key = password || this.masterKey;
    if (!key) {
      throw new Error('Encryption key not set');
    }
    
    return CryptoJS.AES.encrypt(data, key).toString();
  }

  /**
   * Decrypt using CryptoJS (for compatibility)
   */
  decryptCryptoJS(encryptedData: string, password?: string): string {
    const key = password || this.masterKey;
    if (!key) {
      throw new Error('Decryption key not set');
    }
    
    const bytes = CryptoJS.AES.decrypt(encryptedData, key);
    return bytes.toString(CryptoJS.enc.Utf8);
  }
}

/**
 * Credential Manager
 * Securely stores and retrieves credentials
 */
export class CredentialManager {
  private encryption: EncryptionManager;
  private credentials: Map<string, string>;

  constructor(masterKey: string) {
    this.encryption = new EncryptionManager();
    this.encryption.setMasterKey(masterKey);
    this.credentials = new Map();
  }

  /**
   * Store credential
   */
  storeCredential(key: string, value: string): void {
    const encrypted = this.encryption.encrypt(value);
    this.credentials.set(key, encrypted);
  }

  /**
   * Retrieve credential
   */
  getCredential(key: string): string | null {
    const encrypted = this.credentials.get(key);
    if (!encrypted) {
      return null;
    }
    
    try {
      return this.encryption.decrypt(encrypted);
    } catch (error) {
      console.error('Failed to decrypt credential:', error);
      return null;
    }
  }

  /**
   * Remove credential
   */
  removeCredential(key: string): boolean {
    return this.credentials.delete(key);
  }

  /**
   * Check if credential exists
   */
  hasCredential(key: string): boolean {
    return this.credentials.has(key);
  }

  /**
   * Clear all credentials
   */
  clearAll(): void {
    this.credentials.clear();
  }

  /**
   * Export encrypted credentials
   */
  export(): string {
    const data = Array.from(this.credentials.entries());
    return this.encryption.encryptObject(data);
  }

  /**
   * Import encrypted credentials
   */
  import(encryptedData: string): void {
    const data = this.encryption.decryptObject(encryptedData);
    this.credentials = new Map(data);
  }

  /**
   * Get all credential keys
   */
  getKeys(): string[] {
    return Array.from(this.credentials.keys());
  }
}

/**
 * Authentication Manager
 * Handles user authentication and session management
 */
export class AuthenticationManager {
  private encryption: EncryptionManager;
  private sessions: Map<string, {
    userId: string;
    token: string;
    createdAt: number;
    expiresAt: number;
  }>;
  private sessionTimeout: number;

  constructor(sessionTimeout: number = 3600000) { // 1 hour default
    this.encryption = new EncryptionManager();
    this.sessions = new Map();
    this.sessionTimeout = sessionTimeout;
  }

  /**
   * Authenticate user
   */
  authenticate(username: string, password: string, storedPasswordHash: string): boolean {
    const passwordHash = this.encryption.hash(password);
    return this.encryption.verifyHash(password, storedPasswordHash);
  }

  /**
   * Create session
   */
  createSession(userId: string): string {
    const token = this.encryption.generateToken();
    const now = Date.now();
    
    this.sessions.set(token, {
      userId,
      token,
      createdAt: now,
      expiresAt: now + this.sessionTimeout
    });
    
    return token;
  }

  /**
   * Validate session
   */
  validateSession(token: string): boolean {
    const session = this.sessions.get(token);
    if (!session) {
      return false;
    }
    
    if (Date.now() > session.expiresAt) {
      this.sessions.delete(token);
      return false;
    }
    
    return true;
  }

  /**
   * Get user ID from session
   */
  getUserId(token: string): string | null {
    const session = this.sessions.get(token);
    return session?.userId || null;
  }

  /**
   * Revoke session
   */
  revokeSession(token: string): boolean {
    return this.sessions.delete(token);
  }

  /**
   * Revoke all sessions for user
   */
  revokeUserSessions(userId: string): void {
    for (const [token, session] of this.sessions) {
      if (session.userId === userId) {
        this.sessions.delete(token);
      }
    }
  }

  /**
   * Clean expired sessions
   */
  cleanExpiredSessions(): void {
    const now = Date.now();
    for (const [token, session] of this.sessions) {
      if (now > session.expiresAt) {
        this.sessions.delete(token);
      }
    }
  }

  /**
   * Hash password
   */
  hashPassword(password: string): string {
    return this.encryption.hash(password);
  }

  /**
   * Generate API key
   */
  generateApiKey(): string {
    return this.encryption.generateToken(32);
  }
}
