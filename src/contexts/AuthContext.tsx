import React, { createContext, useEffect, useState } from 'react';
import { 
  type User, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  updateProfile
} from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { auth, db, safeFirestoreOperation, signInWithGoogle as firebaseSignInWithGoogle } from '../lib/firebase';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signUp: (email: string, password: string, displayName: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const signUp = async (email: string, password: string, displayName: string) => {
    try {
      // Verify Firebase is properly initialized
      if (!auth.app) {
        throw new Error('Firebase is not properly initialized');
      }
      
      const result = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(result.user, { displayName });
      
      // Create user document in Firestore with safe operation
      await safeFirestoreOperation(async () => {
        await setDoc(doc(db, 'users', result.user.uid), {
          uid: result.user.uid,
          email: result.user.email,
          displayName,
          createdAt: new Date(),
          role: 'organizer'
        });
        console.log('✅ User document created successfully');
      });
      
      // User is successfully created and authenticated at this point
      console.log('User successfully registered and authenticated');
      
    } catch (error: unknown) {
      console.error('Error signing up:', error);
      
      // Handle specific Firebase errors
      const firebaseError = error as { code?: string; message?: string };
      if (firebaseError.code === 'auth/configuration-not-found') {
        throw new Error('Firebase configuration error. Please check your Firebase setup.');
      } else if (firebaseError.code === 'auth/invalid-api-key') {
        throw new Error('Invalid Firebase API key. Please check configuration.');
      } else if (firebaseError.code === 'auth/email-already-in-use') {
        throw new Error('An account with this email already exists.');
      } else if (firebaseError.code === 'auth/weak-password') {
        throw new Error('Password should be at least 6 characters.');
      } else if (firebaseError.code === 'auth/invalid-email') {
        throw new Error('Please enter a valid email address.');
      }
      
      throw error;
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      // Verify Firebase is properly initialized
      if (!auth.app) {
        throw new Error('Firebase is not properly initialized');
      }
      
      const result = await signInWithEmailAndPassword(auth, email, password);
      
      // Try to get user document, but don't fail if Firestore is offline
      try {
        const userDoc = await getDoc(doc(db, 'users', result.user.uid));
        if (userDoc.exists()) {
          console.log('User profile loaded successfully');
        }
      } catch (firestoreError) {
        console.warn('Could not load user profile (user is still authenticated):', firestoreError);
        // Don't throw error - user authentication is successful even if Firestore is offline
      }
      
    } catch (error: unknown) {
      console.error('Error signing in:', error);
      
      // Handle specific Firebase errors
      const firebaseError = error as { code?: string; message?: string };
      if (firebaseError.code === 'auth/configuration-not-found') {
        throw new Error('Firebase configuration error. Please check your Firebase setup.');
      } else if (firebaseError.code === 'auth/invalid-api-key') {
        throw new Error('Invalid Firebase API key. Please check configuration.');
      } else if (firebaseError.code === 'auth/user-not-found') {
        throw new Error('No account found with this email address.');
      } else if (firebaseError.code === 'auth/wrong-password') {
        throw new Error('Incorrect password. Please try again.');
      } else if (firebaseError.code === 'auth/invalid-email') {
        throw new Error('Please enter a valid email address.');
      } else if (firebaseError.code === 'auth/network-request-failed') {
        throw new Error('Network error. Please check your connection and try again.');
      }
      
      throw error;
    }
  };

  const signInWithGoogle = async () => {
    try {
      // Verify Firebase is properly initialized
      if (!auth.app) {
        throw new Error('Firebase is not properly initialized');
      }
      
      // Provider configuration is now handled in firebase.ts
      
      const result = await firebaseSignInWithGoogle();
      
      // If result is null, it means redirect was used - handle on next page load
      if (!result) {
        return;
      }
      
      // Check if user document exists, create if not (with offline error handling)
      try {
        const userDoc = await getDoc(doc(db, 'users', result.user.uid));
        if (!userDoc.exists()) {
          await setDoc(doc(db, 'users', result.user.uid), {
            uid: result.user.uid,
            email: result.user.email,
            displayName: result.user.displayName,
            photoURL: result.user.photoURL,
            createdAt: new Date(),
            role: 'organizer',
            provider: 'google'
          });
        }
      } catch (firestoreError) {
        console.warn('Firestore operation failed (user is still authenticated):', firestoreError);
        // Don't throw error - user is successfully authenticated even if Firestore is offline
      }
    } catch (error: unknown) {
      console.error('Error signing in with Google:', error);
      
      // Handle specific Google sign-in errors
      const firebaseError = error as { code?: string; message?: string };
      if (firebaseError.code === 'auth/configuration-not-found') {
        throw new Error('Firebase configuration error. Please check your Firebase setup.');
      } else if (firebaseError.code === 'auth/popup-closed-by-user') {
        throw new Error('Sign-in cancelled. Please try again.');
      } else if (firebaseError.code === 'auth/network-request-failed') {
        throw new Error('Network error. Please check your connection and try again.');
      } else if (firebaseError.code === 'auth/unauthorized-domain') {
        throw new Error('This domain is not authorized for Google sign-in.');
      } else if (firebaseError.code === 'auth/popup-blocked') {
        throw new Error('Popup blocked. Please allow popups and try again.');
      } else if (firebaseError.code === 'auth/operation-not-allowed') {
        throw new Error('Google sign-in is not enabled. Please contact support.');
      } else if (firebaseError.code === 'auth/invalid-api-key') {
        throw new Error('Invalid Firebase API key. Please check configuration.');
      }
      
      throw error;
    }
  };

  const signOut = async () => {
    try {
      await firebaseSignOut(auth);
    } catch (error) {
      console.error('Error signing out:', error);
      throw error;
    }
  };

  const value = {
    user,
    loading,
    signUp,
    signIn,
    signInWithGoogle,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};