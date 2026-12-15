import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  browserLocalPersistence,
  setPersistence,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getAnalytics, isSupported } from 'firebase/analytics';

export const firebaseConfig = {
  apiKey:
    import.meta.env.VITE_FIREBASE_API_KEY ||
    'AIzaSyBJhhC1ret_JDR9grnhvHAqL8oQfM4rQg',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    'xylofydigitalagency-abec0.firebaseapp.com',
  projectId:
    import.meta.env.VITE_FIREBASE_PROJECT_ID ||
    'xylofydigitalagency-abec0',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    'xylofydigitalagency-abec0.firebasestorage.app',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ||
    '986265278077',
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ||
    '1:986265278077:web:96b088f959366acbc08314',
  measurementId:
    import.meta.env.VITE_FIREBASE_MEASUREMENT_ID ||
    'G-3SQTCZJ92P',
};

export const PRIMARY_ADMIN_EMAIL = 'xylofydigitalcompany@gmail.com';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

// Persist session securely across reloads
if (typeof window !== 'undefined') {
  setPersistence(auth, browserLocalPersistence).catch(() => {
    // Non-fatal in private browsing modes
  });

  // Optional Firebase Analytics when supported
  isSupported()
    .then((ok) => {
      if (ok && firebaseConfig.measurementId) {
        getAnalytics(app);
      }
    })
    .catch(() => {
      // Ignore analytics errors under ad-blockers
    });

  // Optional App Check if reCAPTCHA v3 key is configured
  const recaptchaKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY;
  if (recaptchaKey) {
    import('firebase/app-check')
      .then(({ initializeAppCheck, ReCaptchaV3Provider }) => {
        initializeAppCheck(app, {
          provider: new ReCaptchaV3Provider(recaptchaKey),
          isTokenAutoRefreshEnabled: true,
        });
      })
      .catch(() => {
        // Skip if unavailable
      });
  }
}

let connectionTested = false;
export async function testFirestoreConnection(): Promise<boolean> {
  if (connectionTested) return true;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firestore client is offline. Verify Firebase configuration and network.');
      return false;
    }
    return true;
  }
}
