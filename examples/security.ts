/**
 * Example: Security and Encryption
 */

import { 
  EncryptionManager, 
  CredentialManager,
  AuthenticationManager 
} from '../src';

async function main() {
  console.log('=== Encryption Example ===\n');
  
  // Initialize encryption manager
  const encryption = new EncryptionManager();
  encryption.setMasterKey('my-secret-master-key');
  
  // Encrypt sensitive data
  const sensitiveData = {
    username: 'administrator',
    password: 'super-secret-password',
    host: '192.168.1.100'
  };
  
  const encrypted = encryption.encryptObject(sensitiveData);
  console.log('Encrypted data:', encrypted.substring(0, 50) + '...');
  
  // Decrypt data
  const decrypted = encryption.decryptObject(encrypted);
  console.log('Decrypted data:', decrypted);
  console.log();
  
  // Hash password
  const password = 'user-password-123';
  const hashedPassword = encryption.hash(password);
  console.log('Password hash:', hashedPassword);
  console.log('Hash verified:', encryption.verifyHash(password, hashedPassword));
  console.log();
  
  console.log('=== Credential Manager Example ===\n');
  
  // Credential manager
  const credentials = new CredentialManager('master-key-123');
  
  // Store credentials
  credentials.storeCredential('rdp-host-1', JSON.stringify({
    username: 'admin',
    password: 'password123'
  }));
  
  credentials.storeCredential('rdp-host-2', JSON.stringify({
    username: 'user',
    password: 'pass456'
  }));
  
  console.log('Stored credentials for:', credentials.getKeys());
  
  // Retrieve credential
  const cred1 = credentials.getCredential('rdp-host-1');
  if (cred1) {
    const parsed = JSON.parse(cred1);
    console.log('Retrieved credential:', parsed);
  }
  console.log();
  
  // Export credentials
  const exportedCreds = credentials.export();
  console.log('Exported credentials (encrypted):', exportedCreds.substring(0, 50) + '...');
  console.log();
  
  console.log('=== Authentication Manager Example ===\n');
  
  // Authentication manager
  const auth = new AuthenticationManager(60000); // 1 minute timeout
  
  // Hash password for storage
  const userPassword = 'user-password';
  const storedHash = auth.hashPassword(userPassword);
  console.log('Stored password hash:', storedHash);
  
  // Authenticate user
  const isAuthenticated = auth.authenticate('user', userPassword, storedHash);
  console.log('Authentication successful:', isAuthenticated);
  
  // Create session
  if (isAuthenticated) {
    const sessionToken = auth.createSession('user-123');
    console.log('Session token:', sessionToken);
    
    // Validate session
    const isValid = auth.validateSession(sessionToken);
    console.log('Session valid:', isValid);
    
    // Get user ID from session
    const userId = auth.getUserId(sessionToken);
    console.log('User ID from session:', userId);
    
    // Wait a bit
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Revoke session
    auth.revokeSession(sessionToken);
    console.log('Session revoked');
    
    // Validate again
    const stillValid = auth.validateSession(sessionToken);
    console.log('Session still valid:', stillValid);
  }
  
  console.log();
  console.log('=== Token Generation ===\n');
  
  // Generate various tokens
  console.log('Random token:', encryption.generateToken(16));
  console.log('API key:', auth.generateApiKey());
  console.log('Salt:', encryption.generateSalt());
}

main().catch(console.error);
