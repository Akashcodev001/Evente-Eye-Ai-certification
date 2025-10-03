import { useState, useEffect } from 'react';
import { checkFirestoreConnection } from '../lib/firebase';

export interface ConnectionStatus {
  isOnline: boolean;
  firestoreConnected: boolean;
  lastChecked: Date | null;
}

export const useConnectionStatus = () => {
  const [status, setStatus] = useState<ConnectionStatus>({
    isOnline: navigator.onLine,
    firestoreConnected: true, // Assume connected initially
    lastChecked: null
  });

  useEffect(() => {
    const updateOnlineStatus = () => {
      setStatus(prev => ({ ...prev, isOnline: navigator.onLine }));
    };

    const checkConnection = async () => {
      const firestoreConnected = await checkFirestoreConnection();
      setStatus(prev => ({
        ...prev,
        firestoreConnected,
        lastChecked: new Date()
      }));
    };

    // Check connection on mount
    checkConnection();

    // Listen for online/offline events
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);

    // Check Firestore connection periodically (every 30 seconds)
    const interval = setInterval(checkConnection, 30000);

    return () => {
      window.removeEventListener('online', updateOnlineStatus);
      window.removeEventListener('offline', updateOnlineStatus);
      clearInterval(interval);
    };
  }, []);

  return status;
};

export default useConnectionStatus;