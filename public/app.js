// public/app.js
// Firebase initialization and authentication helpers for FreshPlate

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// 🔥 FIREBASE WEB CONFIG
// Replace with your own Firebase project config if needed
const firebaseConfig = {
  apiKey: "AIzaSyBOcpDQRps1HD212lbrdKuSDt--LUAxlg8",
  authDomain: "myproject-ad087.firebaseapp.com",
  projectId: "myproject-ad087",
  storageBucket: "myproject-ad087.firebasestorage.app",
  messagingSenderId: "186182657364",
  appId: "1:186182657364:web:58913002b208ec1de854c1"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Create or update user profile in Firestore
async function createUserProfile(user, additionalData = {}) {
  if (!user) return;
  
  const userRef = doc(db, "users", user.uid);
  
  try {
    const userSnap = await getDoc(userRef);
    
    if (!userSnap.exists()) {
      // Create new user profile
      await setDoc(userRef, {
        uid: user.uid,
        email: user.email,
        displayName: additionalData.displayName || user.displayName || user.email?.split('@')[0] || 'User',
        photoURL: user.photoURL || null,
        createdAt: serverTimestamp(),
        preferences: {
          defaultDiet: "Any",
          defaultTime: "Under 30 minutes"
        }
      });
      console.log('User profile created');
    }
  } catch (error) {
    console.error('Error creating user profile:', error);
  }
}

// Listen for auth state changes and create profile if needed
onAuthStateChanged(auth, async (user) => {
  if (user) {
    await createUserProfile(user);
  }
});

// Make available to HTML pages
window.auth = auth;
window.db = db;
window.firebaseHelpers = {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  updateProfile,
  createUserProfile
};

// Export for ES modules
export { auth, db, createUserProfile };
