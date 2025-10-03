// Firebase Configuration Test
import { auth, db } from './lib/firebase.ts';

export const testFirebaseConfig = () => {
  try {
    // Test Firebase Auth
    if (auth && auth.app) {
      console.log('✅ Firebase Auth initialized successfully');
      console.log('Project ID:', auth.app.options.projectId);
      console.log('Auth Domain:', auth.app.options.authDomain);
    } else {
      console.error('❌ Firebase Auth not properly initialized');
      return false;
    }

    // Test Firestore
    if (db && db.app) {
      console.log('✅ Firestore initialized successfully');
    } else {
      console.error('❌ Firestore not properly initialized');
      return false;
    }

    return true;
  } catch (error) {
    console.error('❌ Firebase initialization error:', error);
    return false;
  }
};

// Auto-run test in development
if (import.meta.env.DEV) {
  testFirebaseConfig();
}