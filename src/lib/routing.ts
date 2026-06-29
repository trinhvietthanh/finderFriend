// Single source of truth for the top-level route gate, consulted by both
// app/index.tsx (Redirect) and app/_layout.tsx (AuthGate) so they can't drift.

type AuthStatus = 'loading' | 'authenticated' | 'guest';

type GateRoute = '/(auth)/login' | '/(onboarding)' | '/(app)/(tabs)';

/**
 * Decide where the user belongs. Returns null while state is still resolving
 * (auth loading or the onboarding flag not yet read) — callers should wait.
 */
export function resolveRoute(status: AuthStatus, seen: boolean | null): GateRoute | null {
  if (status === 'loading' || seen === null) return null;
  if (status === 'guest') return '/(auth)/login';
  return seen ? '/(app)/(tabs)' : '/(onboarding)';
}
