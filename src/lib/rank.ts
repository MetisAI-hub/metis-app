// Ranks and Form. Names avoid the Agon intensities (Contender, Pro, Champion).
// Rank only goes up, and only by winning a title fight. Form is
// how sharp you are right now: it is built from your stage scores and slips when
// you stop training.
import { formScore, type AppState } from '@/lib/store';

export const RANKS = [
  { name: 'Amateur', line: 'Everyone starts here. Learn the moves, take the hits.' },
  { name: 'Prospect', line: 'You show up and you can hold a call together.' },
  { name: 'Challenger', line: 'You win more calls than you lose. People notice.' },
  { name: 'Headliner', line: 'You beat hard buyers on purpose, not by luck.' },
  { name: 'Undisputed', line: 'The best on the floor. Now defend it.' },
] as const;

/** What it takes to fight for the next rank: TITLE[i] earns RANKS[i + 1]. */
export const TITLE = [
  { rounds: 5, form: 50, difficulty: 1 as const, bar: 65 },
  { rounds: 15, form: 60, difficulty: 2 as const, bar: 70 },
  { rounds: 30, form: 70, difficulty: 3 as const, bar: 75 },
  { rounds: 60, form: 80, difficulty: 3 as const, bar: 85 },
];

/** Title fights are always the full call. */
export const TITLE_DRILL = 'full' as const;

const DAY = 864e5;
/** Days off before Form starts to slip, points lost per day after that, most it can lose. */
const REST_DAYS = 2;
const SLIP_PER_DAY = 3;
const MAX_SLIP = 30;
/** A lost title fight can be fought again after this long. */
export const TITLE_COOLDOWN = 20 * 60 * 60 * 1000;

export const rankOf = (s: AppState) => Math.min(s.rank ?? 0, RANKS.length - 1);

/** Total rounds fought (history keeps only the last 50). */
export const roundsOf = (s: AppState) => Math.max(s.rounds ?? 0, s.history.length);

function lastTrained(s: AppState) {
  return Math.max(s.history[0]?.at ?? 0, s.redos.at(-1) ?? 0);
}

/** Form right now: the stage-score average, minus what slipped while you were away. */
export function formNow(s: AppState, now = Date.now()) {
  const base = formScore(s);
  if (base == null) return { value: null, base: null, daysOff: 0, slip: 0 };
  const last = lastTrained(s);
  const daysOff = last ? Math.floor((now - last) / DAY) : 0;
  const slip = Math.min(MAX_SLIP, Math.max(0, daysOff - REST_DAYS) * SLIP_PER_DAY);
  return { value: Math.max(0, base - slip), base, daysOff, slip };
}

export type TitleStatus =
  | { top: true; rank: number }
  | {
      top: false;
      rank: number;
      next: number;
      req: (typeof TITLE)[number];
      rounds: number;
      form: number;
      ready: boolean;
      /** When a lost title fight can be fought again, if still waiting. */
      waitUntil: number | null;
    };

export function titleStatus(s: AppState, now = Date.now()): TitleStatus {
  const rank = rankOf(s);
  if (rank >= RANKS.length - 1) return { top: true, rank };
  const req = TITLE[rank];
  const rounds = roundsOf(s);
  const form = formNow(s, now).value ?? 0;
  const lost = s.lastTitle && !s.lastTitle.won && s.lastTitle.rank === rank + 1 ? s.lastTitle.at + TITLE_COOLDOWN : 0;
  const waitUntil = lost > now ? lost : null;
  return { top: false, rank, next: rank + 1, req, rounds, form, ready: rounds >= req.rounds && form >= req.form && !waitUntil, waitUntil };
}
