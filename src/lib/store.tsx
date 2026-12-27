// App state: the rep's corner (profile), stage scores, round history and the
// drill Metis has set next. Kept on the phone and saved to the rep's account
// (Supabase table "profiles"), so a new phone picks up where the old one left off.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { DRILLS, drillById, type Drill, type DrillId } from '@/content/drills';
import { STAGES, stageByKey, type StageKey } from '@/content/playbook';
import { useAuth } from '@/lib/auth';
import { setAiAllowed } from '@/lib/consent';
import { live, supabase } from '@/lib/supabase';

export type CallType = 'cold' | 'inbound' | 'person' | 'account';
export type Level = 'learning' | 'standard' | 'expert';

export type Profile = { sell: string; who: string; call: CallType; level: Level; lose: StageKey };

export type RoundRecord = { at: number; drill: DrillId; score: number; headline: string };

export type AppState = {
  profile: Profile | null;
  scores: Partial<Record<StageKey, number>>;
  history: RoundRecord[];
  plan: string;
  next: { id: DrillId; why: string } | null;
  /** Timestamps of re-dos. Examine (the seventh stage) is scored from these in v1. */
  redos: number[];
  /** Has seen the walkthrough. */
  toured?: boolean;
  /** Rank index (see lib/rank). Only goes up, by winning a title fight. */
  rank?: number;
  /** Total rounds fought, all time. */
  rounds?: number;
  /** The last title fight. */
  lastTitle?: { at: number; rank: number; score: number; won: boolean };
  /** Tester account: every title fight is open and the rank can be set by hand.
   *  Only switched on from the Supabase SQL editor, never from inside the app. */
  tester?: boolean;
  /** Playbook lessons finished: stage key to when. */
  lessons?: Partial<Record<StageKey, number>>;
  /** Monthly camps, by camp key ("2026-12"): rounds fought on the camp drill and the camp fight. */
  camps?: Record<string, CampRecord>;
  /** The handle this rep shows on the Ladder, once they have joined. */
  handle?: string;
  /** Opponents fought: the best score against each, by opponent id. 70 or more beats them. */
  beaten?: Record<string, { best: number; at: number }>;
  /** When the rep agreed to rounds being handled by the outside AI services (app/consent). Unset means not agreed. */
  aiOk?: number;
  /** Daily training reminder (lib/reminders). Off until the rep turns it on. */
  remind?: { on: boolean; at: number; asked?: boolean };
};

export type CampRecord = { rounds: number; best: number; fight?: { at: number; score: number; won: boolean } };

const EMPTY: AppState = { profile: null, scores: {}, history: [], plan: '', next: null, redos: [] };
const KEY = 'metis.state.v1';
const WEEK = 7 * 864e5;

type Ctx = {
  ready: boolean;
  state: AppState;
  update: (fn: (s: AppState) => AppState) => void;
  reset: () => void;
};

const StoreCtx = createContext<Ctx | null>(null);

async function pull(userId: string): Promise<AppState | null> {
  const { data, error } = await supabase.from('profiles').select('state').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data?.state ? { ...EMPTY, ...(data.state as AppState) } : null;
}

async function push(userId: string, state: AppState) {
  const { error } = await supabase
    .from('profiles')
    .upsert({ id: userId, state, updated_at: new Date().toISOString() }, { onConflict: 'id' });
  if (error) console.warn('Saving to the account failed', error.message);
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { ready: authReady, userId } = useAuth();
  const [state, setState] = useState<AppState>(EMPTY);
  const [ready, setReady] = useState(false);
  const saveT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pushT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const user = useRef<string | null>(null);

  // Load: the phone's copy first, then the account's copy wins if there is one.
  // A rep with progress from before accounts existed has it uploaded on first sign-in.
  useEffect(() => {
    if (!authReady) return;
    let gone = false;
    user.current = userId;
    setReady(false);
    (async () => {
      let local: AppState = EMPTY;
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) local = { ...EMPTY, ...JSON.parse(raw) };
      } catch {}
      let next = live && !userId ? EMPTY : local;
      if (live && userId) {
        try {
          const remote = await pull(userId);
          if (remote) next = remote;
          else await push(userId, local);
        } catch {
          // Offline: carry on with the phone's copy; it is pushed on the next change.
        }
      }
      if (gone) return;
      setState(next);
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      setReady(true);
    })();
    return () => {
      gone = true;
    };
  }, [authReady, userId]);

  // The coach checks this before anything leaves the phone for the AI services.
  const aiOk = Boolean(state.aiOk);
  useEffect(() => {
    setAiAllowed(aiOk);
  }, [aiOk]);

  const save = useCallback((next: AppState) => {
    if (saveT.current) clearTimeout(saveT.current);
    saveT.current = setTimeout(() => AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {}), 300);
    const uid = user.current;
    if (live && uid) {
      if (pushT.current) clearTimeout(pushT.current);
      pushT.current = setTimeout(() => push(uid, next), 1500);
    }
  }, []);

  const update = useCallback(
    (fn: (s: AppState) => AppState) => {
      setState((prev) => {
        const next = fn(prev);
        save(next);
        return next;
      });
    },
    [save],
  );

  const reset = useCallback(() => {
    setState(EMPTY);
    save(EMPTY);
  }, [save]);

  const value = useMemo(() => ({ ready, state, update, reset }), [ready, state, update, reset]);
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

/** Forget this phone's copy (on sign-out or account delete). */
export async function forgetLocal() {
  await AsyncStorage.removeItem(KEY).catch(() => {});
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('useStore outside StoreProvider');
  return c;
}

/* ---------- derived numbers ---------- */

export function stageScore(s: AppState, k: StageKey): number | null {
  if (k === 'exam') {
    if (!s.redos.length) return null;
    const recent = s.redos.filter((t) => t > Date.now() - WEEK).length;
    return Math.min(100, recent * 25);
  }
  return s.scores[k] ?? null;
}

export function formScore(s: AppState): number | null {
  const vals = STAGES.map((st) => stageScore(s, st.key)).filter((v): v is number => v != null);
  return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
}

export function weakest(s: AppState): { key: StageKey; v: number } | null {
  let w: { key: StageKey; v: number } | null = null;
  for (const st of STAGES.slice(0, 6)) {
    const v = stageScore(s, st.key);
    if (v == null) continue;
    if (!w || v < w.v) w = { key: st.key, v };
  }
  return w;
}

export function drillFor(k: StageKey): Drill {
  return (
    drillById(k) ??
    DRILLS.find((d) => d.stages.includes(k) && d.id !== 'rehearse' && d.id !== 'full') ??
    DRILLS[1]
  );
}

export function todaysDrill(s: AppState): { drill: Drill; why: string } {
  if (s.next) {
    const d = drillById(s.next.id);
    if (d) return { drill: d, why: s.next.why || 'Set by your last round.' };
  }
  const w = weakest(s);
  if (w) {
    const st = stageByKey(w.key);
    return { drill: drillFor(w.key), why: `${st.name} is your lowest stage at ${w.v}.` };
  }
  if (s.profile?.lose) {
    const st = stageByKey(s.profile.lose);
    return { drill: drillFor(s.profile.lose), why: `You said you lose deals at ${st.name.toLowerCase()}. Start there.` };
  }
  return { drill: DRILLS[0], why: 'Start at the start.' };
}

/** Blend a new stage score in: recent rounds count, one bad round does not wreck you. */
export function blend(old: number | undefined, v: number) {
  return old == null ? v : Math.round(old * 0.6 + v * 0.4);
}
