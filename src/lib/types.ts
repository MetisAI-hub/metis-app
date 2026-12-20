// Shapes passed between the app and the coach server (supabase/functions/coach).
export type BuyerCard = {
  name: string;
  role: string;
  company: string;
  situation: string;
  real_concern: string;
  layer: string;
  target: string;
  walk_away: string;
  alternative: string;
  deadline: string;
  decision_group: string;
  tactic: string;
  /** Which kind of voice reads this buyer's lines (set by the coach). */
  voice?: 'feminine' | 'masculine';
  /** The opponent picked on the fight card, if any (see content/opponents). */
  persona?: string;
};

export type Line = { who: 'buyer' | 'seller'; text: string };

export type Verdict = {
  headline: string;
  score: number;
  outcome: 'deal' | 'next step booked' | 'do nothing' | 'lost';
  process: 'good process' | 'mixed process' | 'poor process';
  stages: { key: string; score: number }[];
  strength: { quote: string; why: string };
  fixes: { quote: string; why: string; principle: string; better: string }[];
  trust_ok: boolean;
  trust_note: string;
  found: { target: boolean; walk_away: boolean; alternative: boolean; deadline: boolean; real_concern: boolean };
  redo: { buyer_line: string; why: string };
  plan: string;
  next_drill: string;
  next_why: string;
  /** Ladder points this round earned (set by the coach). */
  ladder?: number;
};

export type RedoResult = { verdict: 'Landed' | 'Closer' | 'Missed'; why: string; model: string; ladder?: number };
