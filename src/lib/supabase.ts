// The app's Supabase client: accounts (email code sign-in) and the saved corner.
// Public values only: the project URL and the publishable key are meant to ship
// inside the app. The secret key, the Claude key and the Deepgram key never
// leave Supabase.
import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://fvupwucjbtljsvpsrufu.supabase.co';
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? 'sb_publishable_bIL0YAMdWraAc0uiyHMofA_pTo5e_ds';

/** Real coach and real accounts. EXPO_PUBLIC_DEMO=1 runs the scripted demo with no sign-in. */
export const live = process.env.EXPO_PUBLIC_DEMO !== '1' && Boolean(SUPABASE_URL && SUPABASE_KEY);

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    // The web build (screenshots only) has no window during static render.
    storage: Platform.OS === 'web' && typeof window === 'undefined' ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Keep the sign-in fresh only while the app is open.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (s) => {
    if (s === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

/** The signed-in rep's access token, refreshed if it ran out. */
export async function accessToken(): Promise<string | null> {
  if (!live) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}
