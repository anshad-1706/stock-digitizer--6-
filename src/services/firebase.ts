import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Configuration loaded directly from firebase-applet-config.json
const firebaseConfig = {
  apiKey: "AIzaSyAbS-whhQ6F_5j5BPTZBTTc6-qxe7jwiXg",
  authDomain: "gen-lang-client-0843887140.firebaseapp.com",
  projectId: "gen-lang-client-0843887140",
  storageBucket: "gen-lang-client-0843887140.firebasestorage.app",
  messagingSenderId: "926928328366",
  appId: "1:926928328366:web:e7d516488490bfdf867f3f"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app, "ai-studio-15c6f788-d30c-43f6-99ab-80f98466c66a");
export const googleProvider = new GoogleAuthProvider();

export { 
  signInWithPopup, 
  signOut,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword
};
