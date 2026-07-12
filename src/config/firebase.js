import { initializeApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: "AIzaSyDfd9J7-R5pC6kUF3R_5249pAqsZfR0dOY",
  authDomain: "audithys.firebaseapp.com",
  projectId: "audithys",
  storageBucket: "audithys.firebasestorage.app",
  messagingSenderId: "535909090064",
  appId: "1:535909090064:web:a62119d87ef1bca4405b95",
  measurementId: "G-ZJFMF2M79L"
};

const app = initializeApp(firebaseConfig);
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage)
});
export const db = getFirestore(app);
export const storage = getStorage(app);
export default app;