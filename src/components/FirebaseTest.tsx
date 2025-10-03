import React, { useEffect, useState } from 'react';
import { testFirestoreConnection } from '../lib/firebase';

interface FirebaseTestProps {
  className?: string;
}

const FirebaseTest: React.FC<FirebaseTestProps> = ({ className }) => {
  const [connectionStatus, setConnectionStatus] = useState<'testing' | 'success' | 'error'>('testing');
  const [errorMessage, setErrorMessage] = useState<string>('');

  useEffect(() => {
    const testConnection = async () => {
      try {
        setConnectionStatus('testing');
        const isConnected = await testFirestoreConnection();
        
        if (isConnected) {
          setConnectionStatus('success');
          setErrorMessage('');
        } else {
          setConnectionStatus('error');
          setErrorMessage('Failed to connect to Firestore');
        }
      } catch (error) {
        console.error('Firebase connection test failed:', error);
        setConnectionStatus('error');
        setErrorMessage(error instanceof Error ? error.message : 'Unknown error occurred');
      }
    };

    testConnection();
  }, []);

  return (
    <div className={`p-4 rounded-lg border-2 ${className || ''}`}>
      <div className="flex items-center space-x-3">
        <div className={`w-3 h-3 rounded-full ${
          connectionStatus === 'testing' ? 'bg-yellow-400 animate-pulse' :
          connectionStatus === 'success' ? 'bg-green-400' :
          'bg-red-400'
        }`}></div>
        <div>
          <p className="font-semibold">
            Firebase Connection: {
              connectionStatus === 'testing' ? 'Testing...' :
              connectionStatus === 'success' ? 'Connected' :
              'Failed'
            }
          </p>
          {errorMessage && (
            <p className="text-sm text-red-600 mt-1">{errorMessage}</p>
          )}
          {connectionStatus === 'success' && (
            <p className="text-sm text-green-600 mt-1">
              ✅ Firestore is working correctly! Check console for test data.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default FirebaseTest;