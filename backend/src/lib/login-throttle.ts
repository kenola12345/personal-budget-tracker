// Account lockout against password guessing. Keyed by email (not by user row) so unknown
// emails behave exactly like real ones and an attacker can't use the lockout to find accounts.
// In-memory on purpose: one API instance, and a restart only forgives an attacker's 15 minutes.

export const MAX_FAILED_LOGINS = 5;
export const LOCK_MS = 15 * 60 * 1000;

type Entry = { failures: number; lastFailureAt: number; lockedUntil: number };

const entries = new Map<string, Entry>();
// Bounds memory if someone sprays random emails.
const MAX_ENTRIES = 10_000;

function key(email: string): string {
  return email.trim().toLowerCase();
}

function sweep(now: number): void {
  for (const [k, e] of entries) {
    if (e.lockedUntil <= now && now - e.lastFailureAt > LOCK_MS) entries.delete(k);
  }
  // Still full after dropping the stale ones: drop the oldest so new attempts are still counted.
  while (entries.size > MAX_ENTRIES) {
    const oldest = entries.keys().next().value;
    if (oldest === undefined) break;
    entries.delete(oldest);
  }
}

/** Seconds left on the lock, or 0 when the email may try. */
export function lockedForSeconds(email: string, now = Date.now()): number {
  const e = entries.get(key(email));
  if (!e || e.lockedUntil <= now) return 0;
  return Math.ceil((e.lockedUntil - now) / 1000);
}

export function recordFailure(email: string, now = Date.now()): void {
  const k = key(email);
  const prev = entries.get(k);
  // Old failures don't count forever: a typo last week shouldn't push today's tries toward a lock.
  const fresh = prev && now - prev.lastFailureAt <= LOCK_MS ? prev.failures : 0;
  const failures = fresh + 1;
  entries.delete(k); // re-insert so Map order stays oldest-first
  entries.set(k, {
    failures: failures >= MAX_FAILED_LOGINS ? 0 : failures,
    lastFailureAt: now,
    lockedUntil: failures >= MAX_FAILED_LOGINS ? now + LOCK_MS : 0,
  });
  if (entries.size > MAX_ENTRIES) sweep(now);
}

export function recordSuccess(email: string): void {
  entries.delete(key(email));
}

/** Test helper. */
export function resetLoginThrottle(): void {
  entries.clear();
}
