// The Ladder: every rep who joined, ranked by the points their scored work earned
// this week or this camp (month). Points are added by the coach on the server
// when it scores a round or a re-do, so the board can't be edited from a phone.
// The app only reads the board and sets the rep's own handle.
import { useCallback, useEffect, useState } from 'react';

import { live, supabase } from '@/lib/supabase';

export type Period = 'week' | 'month';
export type BoardRow = { pos: number; handle: string; belt: number; points: number; rounds: number; best: number; me: boolean };
export type Board = {
  from: string;
  to: string;
  total: number;
  rows: BoardRow[];
  me: { handle: string | null; pos: number | null; points: number; rounds: number };
};

/** What a handle may look like. The server checks the same rule. */
export const HANDLE_RULE = /^[A-Za-z0-9][A-Za-z0-9 ._-]{1,14}[A-Za-z0-9]$/;
export const cleanHandle = (h: string) => h.replace(/\s+/g, ' ').trim();

const CACHE_MS = 45_000;
const cache: Partial<Record<Period, { at: number; board: Board }>> = {};
const listeners = new Set<() => void>();

/** Points or the handle changed: boards on screen load again. */
export function ladderChanged() {
  delete cache.week;
  delete cache.month;
  listeners.forEach((f) => f());
}

/* ---------- demo build (no accounts): a sample board kept in memory ---------- */

const demoMe = { handle: null as string | null, points: 0, rounds: 0 };
const DEMO: [string, number, number, number, number][] = [
  ['Marcus V', 3, 1480, 14, 93],
  ['closer_kate', 2, 1215, 12, 90],
  ['Dev.P', 2, 990, 11, 88],
  ['J Okafor', 1, 742, 8, 86],
  ['solar_sam', 1, 610, 7, 84],
  ['Priya N', 1, 455, 6, 81],
  ['T-Bone', 0, 310, 4, 78],
  ['mia.r', 0, 185, 3, 72],
];

/** Demo builds count points on the phone so the screens have something to show. */
export function demoPoints(pts: number) {
  demoMe.points += pts;
  demoMe.rounds += pts > 20 ? 1 : 0;
  ladderChanged();
  return pts;
}

function demoBoard(period: Period, belt: number): Board {
  const k = period === 'month' ? 3 : 1;
  const all = DEMO.map(([handle, b, points, rounds, best]) => ({ handle, belt: b, points: points * k, rounds: rounds * k, best, me: false }));
  if (demoMe.handle && demoMe.points > 0) all.push({ handle: demoMe.handle, belt, points: demoMe.points, rounds: demoMe.rounds, best: 85, me: true });
  all.sort((a, b) => b.points - a.points);
  const rows = all.map((r, i) => ({ ...r, pos: i + 1 }));
  const now = new Date();
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const from = period === 'month' ? new Date(now.getFullYear(), now.getMonth(), 1) : new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const to = period === 'month' ? new Date(now.getFullYear(), now.getMonth() + 1, 0) : new Date(from.getFullYear(), from.getMonth(), from.getDate() + 6);
  return {
    from: iso(from),
    to: iso(to),
    total: rows.length,
    rows,
    me: { handle: demoMe.handle, pos: rows.find((r) => r.me)?.pos ?? null, points: demoMe.points, rounds: demoMe.rounds },
  };
}

/* ---------- the real thing ---------- */

export class LadderError extends Error {
  constructor(public kind: 'offline' | 'setup') {
    super(kind);
  }
}

export async function fetchBoard(period: Period, belt: number, fresh = false): Promise<Board> {
  if (!live) return demoBoard(period, belt);
  const hit = cache[period];
  if (!fresh && hit && Date.now() - hit.at < CACHE_MS) return hit.board;
  const { data, error } = await supabase.rpc('ladder_board', { period, my_belt: belt });
  if (error) throw new LadderError(error.code ? 'setup' : 'offline');
  if (!data) throw new LadderError('offline');
  const board = data as Board;
  cache[period] = { at: Date.now(), board };
  return board;
}

/** Join the ladder under this handle, or change it. */
export async function joinLadder(handle: string, belt: number): Promise<'ok' | 'taken' | 'bad' | 'blocked'> {
  const h = cleanHandle(handle);
  if (!HANDLE_RULE.test(h)) return 'bad';
  if (!live) {
    if (DEMO.some(([d]) => d.toLowerCase() === h.toLowerCase())) return 'taken';
    demoMe.handle = h;
    ladderChanged();
    return 'ok';
  }
  const { data, error } = await supabase.rpc('ladder_join', { new_handle: h, my_belt: belt });
  if (error) throw new LadderError(error.code ? 'setup' : 'offline');
  if (data === 'ok') ladderChanged();
  return data === 'ok' || data === 'taken' || data === 'blocked' ? data : 'bad';
}

/** Take the rep's name off the ladder. */
export async function leaveLadder(): Promise<void> {
  if (!live) {
    demoMe.handle = null;
  } else {
    const { error } = await supabase.rpc('ladder_leave');
    if (error) throw new LadderError(error.code ? 'setup' : 'offline');
  }
  ladderChanged();
}

export const ladderErrorText = (e: unknown) =>
  e instanceof LadderError && e.kind === 'setup'
    ? 'The ladder is not switched on yet. Try again soon.'
    : 'No signal. Check your connection and pull the ladder up again.';

/** The board for a period, loaded when the screen opens and again whenever points change. */
export function useBoard(period: Period, belt: number) {
  const [board, setBoard] = useState<Board | null>(null);
  const [err, setErr] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const f = () => setTick((n) => n + 1);
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  }, []);

  useEffect(() => {
    let gone = false;
    fetchBoard(period, belt)
      .then((b) => {
        if (gone) return;
        setBoard(b);
        setErr('');
      })
      .catch((e) => {
        if (!gone) setErr(ladderErrorText(e));
      });
    return () => {
      gone = true;
    };
  }, [period, belt, tick]);

  const reload = useCallback(() => {
    delete cache[period];
    setTick((n) => n + 1);
  }, [period]);

  return { board, err, reload };
}

/** "14 DEC TO 20 DEC" from the board's dates. */
export function boardDates(b: Board) {
  const f = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }).toUpperCase();
  };
  return `${f(b.from)} TO ${f(b.to)}`;
}
