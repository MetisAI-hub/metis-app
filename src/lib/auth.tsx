// Who is signed in. Accounts use a one-time code sent by email: no passwords.
// The one exception is an account we set a password on ourselves (App Review
// and test accounts), because nobody there can read the email a code goes to.
import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { live, supabase } from '@/lib/supabase';

type Ctx = {
  /** False until the saved sign-in has been read from the phone. */
  ready: boolean;
  session: Session | null;
  userId: string | null;
  email: string | null;
};

const AuthCtx = createContext<Ctx>({ ready: true, session: null, userId: null, email: null });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!live);

  useEffect(() => {
    if (!live) return;
    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .catch(() => {})
      .finally(() => setReady(true));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const value = useMemo(
    () => ({ ready, session, userId: session?.user.id ?? null, email: session?.user.email ?? null }),
    [ready, session],
  );
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);

/** Step 1: email the rep a sign-in code (creates the account the first time). */
export async function sendCode(email: string) {
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error) throw error;
}

/** Step 2: check the code from the email. */
export async function checkCode(email: string, token: string) {
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw error;
}

/** For an account that was given a password by us (App Review, test accounts). */
export async function passwordSignIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function signOut() {
  await supabase.auth.signOut().catch(() => {});
}
