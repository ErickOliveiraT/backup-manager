import * as SecureStore from 'expo-secure-store';

// Login com o Firebase Auth (e-mail e senha) pela API REST, sem SDK nativo.
// A sessão (ID token + refresh token) fica no SecureStore.
const SESSION_KEY = 'bm_session';
const API_KEY = process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '';

interface Session {
  idToken: string;
  refreshToken: string;
  expiresAt: number; // ms
  email: string;
}

interface TokenResponse {
  idToken: string;
  refreshToken: string;
  expiresIn: string;
  email?: string;
}

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message ?? `HTTP ${res.status}`);
  return data as T;
}

const identity = (method: string) =>
  `https://identitytoolkit.googleapis.com/v1/accounts:${method}?key=${API_KEY}`;

async function saveSession(data: TokenResponse, email: string): Promise<Session> {
  const session: Session = {
    idToken: data.idToken,
    refreshToken: data.refreshToken,
    expiresAt: Date.now() + Number(data.expiresIn) * 1000,
    email,
  };
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
  return session;
}

async function loadSession(): Promise<Session | null> {
  const raw = await SecureStore.getItemAsync(SESSION_KEY);
  return raw ? (JSON.parse(raw) as Session) : null;
}

export async function signIn(email: string, password: string): Promise<void> {
  try {
    const data = await post<TokenResponse>(identity('signInWithPassword'), {
      email,
      password,
      returnSecureToken: true,
    });
    await saveSession(data, email);
  } catch {
    throw new Error('Invalid e-mail or password');
  }
}

/** ID token válido (renova com o refresh token quando falta menos de 1 minuto). */
export async function getToken(): Promise<string | null> {
  const session = await loadSession();
  if (!session) return null;
  if (session.expiresAt - Date.now() > 60_000) return session.idToken;
  try {
    const data = await post<{ id_token: string; refresh_token: string; expires_in: string }>(
      `https://securetoken.googleapis.com/v1/token?key=${API_KEY}`,
      { grant_type: 'refresh_token', refresh_token: session.refreshToken },
    );
    const renewed = await saveSession(
      { idToken: data.id_token, refreshToken: data.refresh_token, expiresIn: data.expires_in },
      session.email,
    );
    return renewed.idToken;
  } catch {
    await clearToken();
    return null;
  }
}

export async function clearToken(): Promise<void> {
  await SecureStore.deleteItemAsync(SESSION_KEY);
}

export async function isAuthenticated(): Promise<boolean> {
  return (await loadSession()) !== null;
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  const session = await loadSession();
  if (!session) throw new Error('Not signed in');
  let fresh: TokenResponse;
  try {
    fresh = await post<TokenResponse>(identity('signInWithPassword'), {
      email: session.email,
      password: currentPassword,
      returnSecureToken: true,
    });
  } catch {
    throw new Error('Current password is incorrect');
  }
  const updated = await post<TokenResponse>(identity('update'), {
    idToken: fresh.idToken,
    password: newPassword,
    returnSecureToken: true,
  });
  await saveSession(updated, session.email);
}
