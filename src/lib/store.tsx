// App state: the rep's corner (profile), stage scores, round history and the
// drill Metis has set next. Saved on the phone for now; moves to Supabase when
// accounts land (build step 4).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { DRILLS, drillById, type Drill, type DrillId } from '@/content/drills';
import { STAGES, stageByKey, type StageKey } from '@/content/playbook';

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
};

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

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(EMPTY);
  const [ready, setReady] = useState(false);
  const saveT = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => raw && setState({ ...EMPTY, ...JSON.parse(raw) }))
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const update = useCallback((fn: (s: AppState) => AppState) => {
    setState((prev) => {
      const next = fn(prev);
      if (saveT.current) clearTimeout(saveT.current);
      saveT.current = setTimeout(() => AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {}), 300);
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    setState(EMPTY);
    AsyncStorage.removeItem(KEY).catch(() => {});
  }, []);

  const value = useMemo(() => ({ ready, state, update, reset }), [ready, state, update, reset]);
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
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
