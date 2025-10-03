// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult } from "firebase/auth";
import { 
  getFirestore, 
  enableNetwork, 
  doc, 
  getDoc, 
  initializeFirestore,
  CACHE_SIZE_UNLIMITED 
} from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getFunctions } from "firebase/functions";

// Your web app's Firebase configuration with enhanced settings
const firebaseConfig = {
  apiKey: "AIzaSyDbD8ZTvuo2ICCRtVh4VtslYDU7m_rROrk",
  authDomain: "eventeyee-25560.firebaseapp.com",
  projectId: "eventeyee-25560",
  storageBucket: "eventeyee-25560.firebasestorage.app",
  messagingSenderId: "512704515277",
  appId: "1:512704515277:web:98cbc01dc5b32afd906d84",
  measurementId: "G-CSQ8PSSXNB"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase services with enhanced configuration
export const auth = getAuth(app);

// Initialize Firestore with enhanced settings for better offline support
export const db = (() => {
  try {
    // Use initializeFirestore for better control over settings
    return initializeFirestore(app, {
      cacheSizeBytes: CACHE_SIZE_UNLIMITED,
      ignoreUndefinedProperties: true,
      experimentalForceLongPolling: false, // Use WebSocket when possible
    });
  } catch (error) {
    // Fallback to regular getFirestore if initializeFirestore fails
    console.warn('Using fallback Firestore initialization:', error);
    return getFirestore(app);
  }
})();

export const storage = getStorage(app);
export const functions = getFunctions(app);

// Configure Google Auth Provider with proper settings
export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');
googleProvider.setCustomParameters({
  prompt: 'select_account'
});

// Enhanced Firestore network management with retry logic
let networkRetryCount = 0;
const MAX_RETRY_ATTEMPTS = 3;
const RETRY_DELAY = 2000;

const enableFirestoreNetwork = async (retryCount = 0): Promise<void> => {
  try {
    await enableNetwork(db);
    console.log('✅ Firestore network connection established');
    networkRetryCount = 0;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    if (retryCount < MAX_RETRY_ATTEMPTS) {
      console.warn(`⚠️ Firestore network attempt ${retryCount + 1} failed, retrying in ${RETRY_DELAY}ms...`);
      setTimeout(() => enableFirestoreNetwork(retryCount + 1), RETRY_DELAY);
    } else {
      console.warn('❌ Firestore network failed after all retries:', errorMessage);
    }
  }
};

// Initialize network management
if (typeof window !== 'undefined') {
  // Initial network setup
  enableFirestoreNetwork();
  
  // Enhanced online/offline monitoring
  let isOnline = navigator.onLine;
  
  const handleOnline = async () => {
    if (!isOnline) {
      isOnline = true;
      console.log('🌐 Network connection restored - reconnecting Firestore...');
      await enableFirestoreNetwork();
    }
  };
  
  const handleOffline = () => {
    isOnline = false;
    console.warn('📵 Network connection lost - Firestore will work offline');
  };
  
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  
  // Periodic connection health check
  setInterval(async () => {
    if (isOnline && navigator.onLine) {
      const isHealthy = await checkFirestoreConnection();
      if (!isHealthy && networkRetryCount < MAX_RETRY_ATTEMPTS) {
        console.warn('🔄 Firestore connection unhealthy, attempting reconnection...');
        networkRetryCount++;
        await enableFirestoreNetwork();
      }
    }
  }, 30000); // Check every 30 seconds
}

// Initialize Analytics (only in production)
let analytics;
if (typeof window !== 'undefined' && import.meta.env.PROD) {
  analytics = getAnalytics(app);
}

// Connect to emulators in development (disabled by default for production use)
// Uncomment and set VITE_USE_FIREBASE_EMULATOR=true in .env to use emulators
/*
if (import.meta.env.DEV && import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true') {
  try {
    connectAuthEmulator(auth, "http://localhost:9099");
    connectFirestoreEmulator(db, "localhost", 8080);
    connectStorageEmulator(storage, "localhost", 9199);
    connectFunctionsEmulator(functions, "localhost", 5001);
    console.log("Connected to Firebase emulators");
  } catch (error) {
    console.log("Emulators already connected or not running:", error);
  }
}
*/

// Utility function to check Firestore connectivity with timeout
export const checkFirestoreConnection = async (timeout = 5000): Promise<boolean> => {
  try {
    const testRef = doc(db, '__connection_test__', 'ping');
    
    // Create a promise that rejects after timeout
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Connection timeout')), timeout);
    });
    
    // Race between the operation and timeout
    await Promise.race([getDoc(testRef), timeoutPromise]);
    return true;
  } catch (error) {
    console.warn('Firestore connectivity test failed:', error);
    return false;
  }
};

// Simple Firestore test function
export const testFirestoreConnection = async (): Promise<boolean> => {
  try {
    const { collection, getDocs } = await import('firebase/firestore');
    const querySnapshot = await getDocs(collection(db, "test"));
    console.log('✅ Firestore connection successful');
    querySnapshot.forEach((doc) => {
      console.log(doc.id, "=>", doc.data());
    });
    return true;
  } catch (error) {
    console.error('❌ Firestore connection failed:', error);
    return false;
  }
};

// Enhanced safe Firestore operation with retry logic
export const safeFirestoreOperation = async <T>(
  operation: () => Promise<T>,
  fallbackValue?: T,
  retries = 2
): Promise<T | undefined> => {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      console.warn(`Firestore operation attempt ${attempt + 1} failed:`, error);
      
      if (attempt === retries) {
        // Last attempt failed
        const errorCode = error instanceof Error && 'code' in error ? (error as { code: string }).code : null;
        if (errorCode === 'unavailable' || errorCode === 'deadline-exceeded') {
          console.warn('Firestore temporarily unavailable, using fallback');
        }
        return fallbackValue;
      }
      
      // Wait before retry (exponential backoff)
      await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 1000));
    }
  }
  return fallbackValue;
};

// Enhanced Google Sign-In with fallback to redirect
export const signInWithGoogle = async () => {
  try {
    // Try popup first
    const result = await signInWithPopup(auth, googleProvider);
    return result;
  } catch (error) {
    console.warn('Google popup sign-in failed, trying redirect:', error);
    
    const errorCode = error instanceof Error && 'code' in error ? (error as { code: string }).code : null;
    if (errorCode === 'auth/popup-blocked' || errorCode === 'auth/popup-closed-by-user') {
      // Fallback to redirect
      await signInWithRedirect(auth, googleProvider);
      return null; // Will complete on redirect
    }
    throw error;
  }
};

// Handle redirect result for Google Sign-In
export const handleGoogleSignInRedirect = async () => {
  try {
    const result = await getRedirectResult(auth);
    return result;
  } catch (error) {
    console.warn('Google redirect sign-in failed:', error);
    return null;
  }
};

export { analytics };
export default app;