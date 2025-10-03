import React from 'react';
import { Wifi, WifiOff, Database, AlertCircle } from 'lucide-react';
import { useConnectionStatus } from '../hooks/useConnectionStatus';

interface ConnectionIndicatorProps {
  className?: string;
  showDetails?: boolean;
}

const ConnectionIndicator: React.FC<ConnectionIndicatorProps> = ({ 
  className = '', 
  showDetails = false 
}) => {
  const { isOnline, firestoreConnected } = useConnectionStatus();

  if (isOnline && firestoreConnected) {
    return showDetails ? (
      <div className={`flex items-center space-x-2 text-green-400 ${className}`}>
        <Wifi className="h-4 w-4" />
        <span className="text-sm">Connected</span>
      </div>
    ) : null;
  }

  return (
    <div className={`flex items-center space-x-2 ${className}`}>
      {!isOnline ? (
        <>
          <WifiOff className="h-4 w-4 text-red-400" />
          {showDetails && <span className="text-sm text-red-400">Offline</span>}
        </>
      ) : !firestoreConnected ? (
        <>
          <AlertCircle className="h-4 w-4 text-yellow-400" />
          {showDetails && (
            <span className="text-sm text-yellow-400">
              Limited connectivity
            </span>
          )}
        </>
      ) : (
        <>
          <Database className="h-4 w-4 text-green-400" />
          {showDetails && <span className="text-sm text-green-400">Connected</span>}
        </>
      )}
    </div>
  );
};

export default ConnectionIndicator;