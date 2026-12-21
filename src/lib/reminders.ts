// Daily training reminders. One local notification a day at the time the rep
// picks, and only on days they have not trained yet. Nothing goes through a
// server: the phone schedules the coming week itself and redoes it whenever the
// app opens or a round, re-do or lesson is saved, so training today cancels
// today's nudge.
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState as RNAppState, Platform } from 'react-native';

import { CAMP_ROUNDS, campStatus } from '@/lib/camp';
import { track } from '@/lib/observe';
import { todaysDrill, useStore, type AppState } from '@/lib/store';

/** The rep's reminder setting. at = minutes after midnight, phone's own time. */
export type Remind = { on: boolean; at: number; asked?: boolean };

export const REMIND_TIMES = [
  { id: 7 * 60, name: '7 AM', hint: 'Before work' },
  { id: 12 * 60, name: '12 PM', hint: 'Lunch' },
  { id: 17 * 60 + 30, name: '5:30 PM', hint: 'After work' },
  { id: 20 * 60, name: '8 PM', hint: 'Evening' },
] as const;

export const timeName = (at: number) => {
  const h = Math.floor(at / 60);
  const m = at % 60;
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
};

/** The time to offer after a round: now, rounded to the half hour, kept between 6 AM and 9 PM. */
export function suggestTime(now = new Date()) {
  const mins = Math.round((now.getHours() * 60 + now.getMinutes()) / 30) * 30;
  return Math.min(21 * 60, Math.max(6 * 60, mins));
}

const DAY = 864e5;
/** Days scheduled ahead. Opening the app tops this up. */
const AHEAD = 7;
const CHANNEL = 'training';
const native = Platform.OS === 'ios' || Platform.OS === 'android';

// Inside the app the rep is already training, so a reminder that fires then stays quiet.
if (native) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

/** Ask the phone for permission to show reminders. True when allowed. */
export async function allowReminders(): Promise<boolean> {
  if (!native) return false;
  const now = await Notifications.getPermissionsAsync();
  if (now.granted) return true;
  if (!now.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return asked.granted;
}

const lastTrained = (s: AppState) =>
  Math.max(s.history[0]?.at ?? 0, s.redos.at(-1) ?? 0, ...Object.values(s.lessons ?? {}).map((t) => t ?? 0));

/** The words for the reminder that fires at `when`, the k-th one in the week. */
export function reminderLine(s: AppState, when: number, k: number): { title: string; body: string } {
  const last = lastTrained(s);
  const daysOff = last ? Math.floor((when - last) / DAY) : 0;
  // Form starts to slip after two days off (lib/rank), so say so the day it does.
  if (last && daysOff >= 2) {
    return {
      title: `${daysOff} days off.`,
      body: 'Your form is slipping, 3 points a day from here. One round stops it.',
    };
  }
  const camp = campStatus(s, when);
  if (!camp.won && camp.camp.daysLeft <= 5 && camp.rounds < CAMP_ROUNDS) {
    const left = camp.camp.daysLeft;
    return {
      title: `${camp.camp.theme.name}: ${left} ${left === 1 ? 'day' : 'days'} left`,
      body: `You're on ${camp.rounds} of ${CAMP_ROUNDS} camp rounds. Get them in before the month closes.`,
    };
  }
  const { drill } = todaysDrill(s);
  const lines = [
    { title: 'Your buyer is waiting.', body: `Today's drill: ${drill.name}. One round, ten minutes.` },
    { title: 'Too good to automate.', body: 'That takes reps. Get one in today.' },
    { title: 'Pick up the phone.', body: 'A buyer is ready to push back. Go and earn the next step.' },
    { title: 'Nobody is watching.', body: "That's when the good ones practise. One round." },
  ];
  return lines[k % lines.length];
}

function trainedSince(s: AppState, t: number) {
  return lastTrained(s) >= t;
}

/** Clear and set the coming week's reminders from the rep's state. */
export async function scheduleReminders(s: AppState, now = Date.now()) {
  if (!native) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  const r = s.remind;
  if (!r?.on || !s.profile) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Training reminders',
      importance: AndroidImportance.DEFAULT,
    });
  }
  const today = new Date(now);
  for (let d = 0; d < AHEAD; d++) {
    // Built from the calendar date so daylight saving changes keep the same clock time.
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + d);
    const when = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(r.at / 60), r.at % 60).getTime();
    if (when <= now + 60_000) continue;
    if (d === 0 && trainedSince(s, day.getTime())) continue;
    const { title, body } = reminderLine(s, when, Math.floor(when / DAY));
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true, data: { go: '/agon' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: CHANNEL },
    });
  }
}

/** Keeps the week's reminders current and opens the Agon when one is tapped. Mount once. */
export function useReminders() {
  const { ready, state } = useStore();
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  }, [state]);
  // Only the things that change what gets scheduled.
  const key = [
    ready,
    state.remind?.on,
    state.remind?.at,
    !!state.profile,
    state.history[0]?.at,
    state.redos.length,
    Object.keys(state.lessons ?? {}).length,
    state.profile?.lose,
  ].join('|');

  useEffect(() => {
    if (!ready || !native) return;
    scheduleReminders(state).catch(() => {});
    // Only the fields in key change what is scheduled.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready]);

  // Coming back to the app tops the week up and refreshes the words.
  useEffect(() => {
    if (!native) return;
    const sub = RNAppState.addEventListener('change', (st) => {
      if (st === 'active' && latest.current.remind?.on) scheduleReminders(latest.current).catch(() => {});
    });
    return () => sub.remove();
  }, []);

  // A tapped reminder opens the Agon, whether the app was running or not.
  useEffect(() => {
    if (!ready || !native) return;
    const seen = new Set<string>();
    const open = (r: Notifications.NotificationResponse | null) => {
      if (!r) return;
      const id = r.notification.request.identifier;
      if (seen.has(id)) return;
      seen.add(id);
      track('reminder_opened');
      if (r.notification.request.content.data?.go === '/agon') router.push('/agon');
      Notifications.clearLastNotificationResponse();
    };
    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [ready]);
}
