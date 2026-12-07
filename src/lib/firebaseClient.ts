import { getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

let authInstance: ReturnType<typeof getAuth> | null = null;

function ensureFirebaseAuth() {
  if (!firebaseConfig?.apiKey || !firebaseConfig?.projectId) {
    throw new Error('Google sign-in is not configured in this environment.');
  }
  if (!authInstance) {
    const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
    authInstance = getAuth(app);
  }
  return authInstance;
}

export async function signInWithGooglePopup(): Promise<string> {
  const auth = ensureFirebaseAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user.getIdToken();
}
