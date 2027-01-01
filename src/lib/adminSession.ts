const SESSION_MINUTES = 30;
const KEY_PREFIX = 'flyero-admin-session:';

const key = (userId: string) => `${KEY_PREFIX}${userId}`;

const read = (userId: string): number | null => {
  try {
    const raw = localStorage.getItem(key(userId));
    if (!raw) return null;
    const at = Number(raw);
    return Number.isFinite(at) ? at : null;
  } catch {
    return null;
  }
};

/** Seconds left before the admin console asks for a fresh authenticator code. */
export function adminSessionSecondsLeft(userId: string): number {
  const at = read(userId);
  if (!at) return 0;
  const left = Math.round((at + SESSION_MINUTES * 60_000 - Date.now()) / 1000);
  return left > 0 ? left : 0;
}

export function adminSessionActive(userId: string): boolean {
  return adminSessionSecondsLeft(userId) > 0;
}

export function markAdminSession(userId: string): void {
  try {
    localStorage.setItem(key(userId), String(Date.now()));
  } catch {
    /* private mode: the console simply asks for a code again */
  }
}

/** Slides the 30 minute window forward while the console is in use. */
export function touchAdminSession(userId: string): void {
  if (adminSessionActive(userId)) markAdminSession(userId);
}

export function clearAdminSession(userId: string): void {
  try {
    localStorage.removeItem(key(userId));
  } catch {
    /* nothing to clear */
  }
}

export const ADMIN_SESSION_MINUTES = SESSION_MINUTES;
