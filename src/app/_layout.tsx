import { Anton_400Regular } from '@expo-google-fonts/anton';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { JetBrainsMono_500Medium, JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SignIn } from '@/components/sign-in';
import { identify, withCrashReports } from '@/lib/observe';
import { PurchasesProvider } from '@/lib/purchases';
import { AuthProvider, useAuth } from '@/lib/auth';
import { useReminders } from '@/lib/reminders';
import { RoundProvider } from '@/lib/round';
import { StoreProvider, useStore } from '@/lib/store';
import { live } from '@/lib/supabase';
import { color } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Gate() {
  const { ready } = useStore();
  const auth = useAuth();
  const [fonts] = useFonts({
    Anton_400Regular,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    JetBrainsMono_500Medium,
    JetBrainsMono_700Bold,
  });
  // Signed out: only the sign-in screen. Demo builds skip accounts.
  const signedOut = live && auth.ready && !auth.session;
  const loaded = fonts && auth.ready && (signedOut || ready);
  useEffect(() => {
    identify(auth.userId ?? null);
  }, [auth.userId]);
  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => {});
  }, [loaded]);
  if (!loaded) return null;
  if (signedOut) return <SignIn />;
  return <App />;
}

function App() {
  useReminders();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg }, animation: 'fade' }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="onboarding" />
      <Stack.Screen name="tour" options={{ gestureEnabled: false }} />
      <Stack.Screen name="ring" options={{ gestureEnabled: false, animation: 'slide_from_bottom' }} />
      <Stack.Screen name="verdict" options={{ gestureEnabled: false }} />
      <Stack.Screen name="stage/[key]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="lesson/[key]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="paywall" options={{ animation: 'slide_from_bottom' }} />
      <Stack.Screen name="consent" options={{ animation: 'slide_from_bottom' }} />
      <Stack.Screen name="ranks" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="camp" options={{ animation: 'slide_from_right' }} />
    </Stack>
  );
}

function RootLayout() {
  return (
    <SafeAreaProvider style={{ backgroundColor: color.bg }}>
      <StatusBar style="light" />
      <AuthProvider>
        <StoreProvider>
          <PurchasesProvider>
            <RoundProvider>
              <Gate />
            </RoundProvider>
          </PurchasesProvider>
        </StoreProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

export default withCrashReports(RootLayout);
