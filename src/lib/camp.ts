// Camps: one a month. Each camp takes one part of the call and makes it the
// month's work: rounds on the camp drill, re-dos, the lesson, then the camp
// fight. Win the fight and the camp goes on your record for good.
import type { DrillId } from '@/content/drills';
import type { StageKey } from '@/content/playbook';
import { rankOf, TITLE_COOLDOWN } from '@/lib/rank';
import type { AppState, CampRecord } from '@/lib/store';

export type CampTheme = {
  /** The drill the camp is fought on. */
  drill: DrillId;
  /** The lesson that goes with it. */
  stage: StageKey;
  name: string;
  /** Headline, one line each. */
  lines: [string, string];
  brief: string;
};

/** The camps, in the order the months take them. January starts with the opener. */
export const CAMPS: CampTheme[] = [
  { drill: 'open', stage: 'open', name: 'The Opener', lines: ['Own the', 'first ten.'], brief: 'This month you win the first ten seconds. Context, a reason, and they stay on the line.' },
  { drill: 'diag', stage: 'diag', name: 'The Dig', lines: ['Dig three', 'layers down.'], brief: 'This month you find the real problem before you pitch anything.' },
  { drill: 'reframe', stage: 'reframe', name: 'The Reframe', lines: ['Teach them', 'something.'], brief: 'This month you move the buyer who is happy where they are.' },
  { drill: 'ladder', stage: 'prove', name: 'The Wall', lines: ['Climb', 'the wall.'], brief: 'This month objections stop being walls. Acknowledge, ask, answer.' },
  { drill: 'price', stage: 'agree', name: 'The Squeeze', lines: ['Hold', 'your price.'], brief: 'This month you hold your number without a fight and trade, never give.' },
  { drill: 'stall', stage: 'agree', name: 'The Close', lines: ['Beat the', 'do-nothing.'], brief: 'This month "let me think about it" stops being the end of your calls.' },
];

/** The month's work before the camp fight opens. */
export const CAMP_ROUNDS = 10;
export const CAMP_REDOS = 4;
/** Score to win the camp fight. */
export const CAMP_BAR = 70;

const DAY = 864e5;
const keyOf = (y: number, m: number) => `${y}-${String(m + 1).padStart(2, '0')}`;

export type Camp = { key: string; theme: CampTheme; start: number; end: number; daysLeft: number; month: string };

/** The camp for a month. Months are the rep's own calendar months. */
export function campAt(year: number, month: number, now = Date.now()): Camp {
  const start = new Date(year, month, 1).getTime();
  const end = new Date(year, month + 1, 1).getTime();
  const n = ((year * 12 + month) % CAMPS.length + CAMPS.length) % CAMPS.length;
  return {
    key: keyOf(year, month),
    theme: CAMPS[n],
    start,
    end,
    daysLeft: Math.max(0, Math.ceil((end - now) / DAY)),
    month: new Date(year, month, 1).toLocaleDateString('en-AU', { month: 'long', year: 'numeric' }),
  };
}

export function campNow(now = Date.now()): Camp {
  const d = new Date(now);
  return campAt(d.getFullYear(), d.getMonth(), now);
}

export function campByKey(key: string): Camp | null {
  const [y, m] = key.split('-').map(Number);
  return y && m ? campAt(y, m - 1) : null;
}

/** The camp fight gets harder once you are a Hunter: Pro first, then Champion. */
export const campDifficulty = (s: AppState): 2 | 3 => (rankOf(s) >= 2 ? 3 : 2);

export type CampStatus = {
  camp: Camp;
  rec: CampRecord;
  rounds: number;
  redos: number;
  lesson: boolean;
  /** All of the month's work is done. */
  worked: boolean;
  won: boolean;
  /** The camp fight can be fought now. */
  ready: boolean;
  /** When a lost camp fight can be fought again, if still waiting. */
  waitUntil: number | null;
};

export function campStatus(s: AppState, now = Date.now()): CampStatus {
  const camp = campNow(now);
  const rec = s.camps?.[camp.key] ?? { rounds: 0, best: 0 };
  const redos = s.redos.filter((t) => t >= camp.start && t < camp.end).length;
  const lesson = (s.lessons?.[camp.theme.stage] ?? 0) >= camp.start;
  const worked = rec.rounds >= CAMP_ROUNDS && redos >= CAMP_REDOS && lesson;
  const won = !!rec.fight?.won;
  const lost = rec.fight && !rec.fight.won ? rec.fight.at + TITLE_COOLDOWN : 0;
  const waitUntil = lost > now ? lost : null;
  return { camp, rec, rounds: rec.rounds, redos, lesson, worked, won, ready: !won && !waitUntil && (worked || !!s.tester), waitUntil };
}

/** Add a scored round to the camp it belongs to. */
export function campAfterRound(
  s: AppState,
  drill: DrillId,
  score: number,
  fightKey: string | undefined,
  now = Date.now(),
): AppState['camps'] {
  const camp = campNow(now);
  const key = fightKey ?? camp.key;
  const theme = campByKey(key)?.theme ?? camp.theme;
  if (drill !== theme.drill) return s.camps;
  const rec = s.camps?.[key] ?? { rounds: 0, best: 0 };
  return {
    ...(s.camps ?? {}),
    [key]: {
      rounds: rec.rounds + 1,
      best: Math.max(rec.best, score),
      fight: fightKey ? { at: now, score, won: score >= CAMP_BAR } : rec.fight,
    },
  };
}

/** Past camps the rep trained in or fought, newest first. */
export function campHistory(s: AppState, now = Date.now()) {
  const cur = campNow(now).key;
  return Object.keys(s.camps ?? {})
    .filter((k) => k < cur)
    .sort()
    .reverse()
    .map((k) => ({ camp: campByKey(k)!, rec: s.camps![k] }))
    .filter((x) => x.camp);
}

/** Camps won, all time. */
export const campsWon = (s: AppState) => Object.values(s.camps ?? {}).filter((r) => r.fight?.won).length;
