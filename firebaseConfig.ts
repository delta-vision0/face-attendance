
// ------------------------------------------------------------------
// FIREBASE CONFIGURATION
// ------------------------------------------------------------------

export const firebaseConfig = {
  apiKey: "AIzaSyB2KZ5cmcZucUgGeeU52Gx2njSBFUeRBLc",
  authDomain: "face-attendance-5a624.firebaseapp.com",
  projectId: "face-attendance-5a624",
  storageBucket: "face-attendance-5a624.firebasestorage.app",
  messagingSenderId: "743993748068",
  appId: "1:743993748068:web:02ccf10183d7dc7fc58d71",
  measurementId: "G-47TZPNS90K"
};

// Helper to check if config is actually set
export const isFirebaseConfigured = () => {
  return firebaseConfig.apiKey !== "PASTE_YOUR_FIREBASE_API_KEY" && firebaseConfig.apiKey.length > 0;
};
