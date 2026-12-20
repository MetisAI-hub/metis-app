// The round in progress: drill, difficulty, the hidden buyer and the transcript.
// Kept in memory only; the result is saved to the store when the verdict lands.
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import type { Drill } from '@/content/drills';
import type { BuyerCard, Line, Verdict } from '@/lib/types';

export type Round = {
  drill: Drill;
  difficulty: 1 | 2 | 3;
  buyer: BuyerCard;
  log: Line[];
  startedAt: number;
  verdict?: Verdict;
  /** Set when this round is a title fight for that rank index. */
  title?: number;
  /** Set when this round is the camp fight for that camp (its key, e.g. "2026-12"). */
  camp?: string;
  /** The opponent picked for this round, if any (see content/opponents). */
  opponent?: string;
};

type Ctx = { round: Round | null; setRound: (r: Round | null | ((r: Round | null) => Round | null)) => void };
const RoundCtx = createContext<Ctx | null>(null);

export function RoundProvider({ children }: { children: ReactNode }) {
  const [round, setRound] = useState<Round | null>(null);
  const value = useMemo(() => ({ round, setRound }), [round]);
  return <RoundCtx.Provider value={value}>{children}</RoundCtx.Provider>;
}

export function useRound() {
  const c = useContext(RoundCtx);
  if (!c) throw new Error('useRound outside RoundProvider');
  return c;
}
