// Crash reports (Sentry) and usage (PostHog). Both stay off until their public
// keys are set, so the app runs the same without them. Only the account id is
// sent, never the email, and no call audio or transcripts.
import * as Sentry from '@sentry/react-native';
import PostHog from 'posthog-react-native';
import { Platform } from 'react-native';

/** Public client keys: they are meant to ship inside the app. */
const SENTRY_DSN = process.env.EXPO_PUBLIC_SENTRY_DSN ??
  'https://5ee6eddbdb39527df41ccf77431eb4d2@o4512631990845440.ingest.us.sentry.io/4512631995564032';
const POSTHOG_KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY ?? 'phc_rFUVSvzz35NoWv8m8WtF5SuxGkuG7fPoau8kVRmU7WkX';
const POSTHOG_HOST = process.env.EXPO_PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com';

const web = Platform.OS === 'web';

export const crashReportsOn = Boolean(SENTRY_DSN) && !web;
if (crashReportsOn) {
  Sentry.init({
    dsn: SENTRY_DSN,
    sendDefaultPii: false,
    tracesSampleRate: 0.2,
    environment: __DEV__ ? 'development' : 'production',
  });
}

const posthog = POSTHOG_KEY && !web ? new PostHog(POSTHOG_KEY, { host: POSTHOG_HOST }) : null;
export const usageOn = posthog != null;

/** Wraps the root so Sentry can catch render crashes. A no-op when it is off. */
export const withCrashReports = <P extends Record<string, unknown>>(C: React.ComponentType<P>) =>
  crashReportsOn ? Sentry.wrap(C) : C;

/** The events Metis counts. Keep the list short and plain. */
export type Event =
  | 'round_started'
  | 'round_finished'
  | 'title_fight'
  | 'lesson_done'
  | 'ladder_joined'
  | 'camp_fight'
  | 'opponent_beaten'
  | 'paywall_viewed'
  | 'subscribed'
  | 'reminders_on'
  | 'reminders_off'
  | 'reminder_opened'
  | 'ai_allowed'
  | 'ai_withdrawn';

export function track(event: Event, props?: Record<string, string | number | boolean>) {
  posthog?.capture(event, props);
}

export function identify(userId: string | null) {
  if (userId) {
    posthog?.identify(userId);
    if (crashReportsOn) Sentry.setUser({ id: userId });
  } else {
    posthog?.reset();
    if (crashReportsOn) Sentry.setUser(null);
  }
}

export function reportError(e: unknown) {
  if (crashReportsOn) Sentry.captureException(e);
}
