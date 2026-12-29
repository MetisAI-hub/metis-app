// Training reminders. One local notification a day at the time the rep picks, and
// only on days they have not trained yet. A rep who stays away longer than a week
// gets four more, further and further apart, and then Metis goes quiet. Nothing
// goes through a server: the phone schedules them all itself and redoes it
// whenever the app opens or a round, re-do or lesson is saved, so training today
// cancels today's nudge and opening the app pushes the later ones back.
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState as RNAppState, Platform } from 'react-native';

import { CAMP_ROUNDS, campStatus } from '@/lib/camp';
import { track } from '@/lib/observe';
import { formNow } from '@/lib/rank';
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
/** Days in a row that get a nudge. Opening the app tops this up. */
const AHEAD = 7;
/** Days after the app was last open that get a comeback nudge. The last one says it is the last. */
const COMEBACK = [10, 14, 21, 30];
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

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

/** Days since the rep last trained, and the form points that has cost them, at `when`. */
function away(s: AppState, when: number) {
  const last = lastTrained(s);
  const form = formNow(s, when);
  return {
    trained: last > 0,
    off: last ? Math.floor((when - last) / DAY) : 0,
    lost: form.base == null || form.value == null ? 0 : Math.round(form.base - form.value),
    hasForm: form.base != null,
  };
}

/** The words for the daily reminder that fires at `when`, the k-th one in the week. */
export function reminderLine(s: AppState, when: number, k: number): { title: string; body: string } {
  const { off, lost, hasForm } = away(s, when);
  // Form starts to slip after two days off (lib/rank), so say so the day it does.
  if (off >= 2) {
    if (hasForm && off === 2) {
      return { title: '2 days off.', body: 'Your form is slipping, 3 points a day from here. One round stops it.' };
    }
    const lines = lost
      ? [
          { title: `${days(off)} off.`, body: `Your form is down ${lost} points. One round stops the slide.` },
          { title: `Down ${lost} points.`, body: `That's what ${days(off)} off costs. Ten minutes turns it around.` },
          { title: 'Too good to automate.', body: `${days(off)} off says otherwise. Get one round in.` },
        ]
      : [
          { title: `${days(off)} off.`, body: 'One round, ten minutes. Get back in.' },
          { title: 'Your buyer is waiting.', body: `It's been ${days(off)}. One round, ten minutes.` },
        ];
    return lines[k % lines.length];
  }
  const camp = campStatus(s, when);
  // Only for a rep who has started the camp: "0 of 10, two days left" sends nobody training.
  if (!camp.won && camp.camp.daysLeft <= 5 && camp.rounds > 0 && camp.rounds < CAMP_ROUNDS) {
    return {
      title: `${camp.camp.theme.name}: ${days(camp.camp.daysLeft)} left`,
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

/** The words for the n-th comeback reminder (0 to 3), for a rep who has stayed away. */
export function comebackLine(s: AppState, when: number, n: number): { title: string; body: string } {
  const { trained, off, lost } = away(s, when);
  if (n >= COMEBACK.length - 1) {
    return { title: 'Last bell.', body: 'This is our last reminder. Your corner is still here when you want it.' };
  }
  if (!trained) {
    return [
      { title: 'Your first buyer is still waiting.', body: 'One round, ten minutes. Find out where you lose the deal.' },
      { title: 'Too good to automate?', body: 'Only if you train. Your first round takes ten minutes.' },
      { title: 'You never took the first round.', body: 'Nobody is watching and nothing is on the line. Try one.' },
    ][n];
  }
  return [
    { title: 'Your buyer called back.', body: `It's been ${days(off)}. Pick up and take one round.` },
    { title: 'Too good to automate?', body: `Only if you keep training. ${days(off)} off so far.` },
    {
      title: `${days(off)} off.`,
      body: lost > 0 ? `Your form is down ${lost} points. One round stops the slide.` : 'One round, ten minutes. Get back in.',
    },
  ][n];
}

function trainedSince(s: AppState, t: number) {
  return lastTrained(s) >= t;
}

export type Planned = { when: number; day: number; kind: 'daily' | 'comeback'; title: string; body: string };

/** Every reminder to schedule for a rep who does not open the app again after `now`. */
export function planReminders(s: AppState, now = Date.now()): Planned[] {
  const r = s.remind;
  if (!r?.on || !s.profile) return [];
  const today = new Date(now);
  const plan: Planned[] = [];
  for (const d of [...Array(AHEAD).keys(), ...COMEBACK]) {
    // Built from the calendar date so daylight saving changes keep the same clock time.
    const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate() + d);
    const when = new Date(
      midnight.getFullYear(),
      midnight.getMonth(),
      midnight.getDate(),
      Math.floor(r.at / 60),
      r.at % 60,
    ).getTime();
    if (when <= now + 60_000) continue;
    if (d === 0 && trainedSince(s, midnight.getTime())) continue;
    const back = COMEBACK.indexOf(d);
    plan.push(
      back < 0
        ? { when, day: d, kind: 'daily', ...reminderLine(s, when, Math.floor(when / DAY)) }
        : { when, day: d, kind: 'comeback', ...comebackLine(s, when, back) },
    );
  }
  return plan;
}

async function setReminders(s: AppState, now: number) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const plan = planReminders(s, now);
  if (!plan.length) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Training reminders',
      importance: AndroidImportance.DEFAULT,
    });
  }
  for (const { when, day, kind, title, body } of plan) {
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true, data: { go: '/agon', kind, day } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: CHANNEL },
    });
  }
}

// One at a time: two at once could each clear the list and then both fill it,
// and the rep would get every reminder twice.
let turn: Promise<void> = Promise.resolve();

/** Clear and set the reminders from the rep's state. */
export function scheduleReminders(s: AppState, now = Date.now()): Promise<void> {
  if (!native) return Promise.resolve();
  const run = turn.then(() => setReminders(s, now));
  turn = run.catch(() => {});
  return run;
}

/** Keeps the reminders current and opens the Agon when one is tapped. Mount once. */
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

  // Coming back to the app starts the count again and refreshes the words.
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
      const data = r.notification.request.content.data;
      track('reminder_opened', { kind: String(data?.kind ?? 'daily'), day: Number(data?.day ?? 0) });
      if (data?.go === '/agon') router.push('/agon');
      Notifications.clearLastNotificationResponse();
    };
    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [ready]);
}
