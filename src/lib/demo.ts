// Scripted stand-in for Claude, used only until Supabase and the API key are
// set up. It reacts to a few behaviours (questions, reusing the buyer's words,
// pitching early) so the screens can be tried end to end. It is not the coach.
import type { Drill } from '@/content/drills';
import type { Profile } from '@/lib/store';
import type { BuyerCard, Line, RedoResult, Verdict } from '@/lib/types';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function makeBuyer(p: Profile, _d: Drill): Promise<BuyerCard> {
  await wait(700);
  return {
    name: 'Dana Whitfield',
    role: 'Operations manager',
    company: 'Southbank Logistics',
    situation: `Looking at options for ${p.sell.toLowerCase() || 'what you sell'}, but in no hurry.`,
    real_concern: 'Got burned by a supplier who over-promised last year and had to explain it to the boss.',
    layer: 'self',
    target: '$18,000',
    walk_away: '$22,500',
    alternative: 'Stick with the current setup and patch it',
    deadline: 'Budget closes end of March',
    decision_group: 'The finance director signs off',
    tactic: 'Flinches at the first price',
    voice: 'feminine',
  };
}

const LINES = [
  "Yeah, hi. I've got about five minutes, what's this about?",
  "Right. We've looked at a few of these. What makes yours different?",
  "Honestly, the current setup is fine most days. It's just a pain when things get busy.",
  'Last time we changed suppliers it went badly. I had to wear that.',
  "Price matters, but I'd need to run anything past finance anyway.",
  "Well... I'd have to think about it.",
  "Okay. If you can show me how it'd go on our numbers, I'll book thirty minutes next Tuesday with finance in the room.",
];

export async function buyerTurn(_b: BuyerCard, log: Line[]): Promise<{ text: string; ended: boolean }> {
  await wait(900);
  const sellerTurns = log.filter((l) => l.who === 'seller').length;
  const last = [...log].reverse().find((l) => l.who === 'seller')?.text ?? '';
  if (sellerTurns > 0 && last.length > 400) return { text: "Sorry, you lost me. What's the actual point?", ended: false };
  const i = Math.min(sellerTurns, LINES.length - 1);
  return { text: LINES[i], ended: i === LINES.length - 1 };
}

export async function scoreRound(drill: Drill, buyer: BuyerCard, log: Line[]): Promise<Verdict> {
  await wait(1200);
  const seller = log.filter((l) => l.who === 'seller');
  const qs = seller.filter((l) => l.text.includes('?')).length;
  const base = Math.max(15, Math.min(85, 30 + qs * 12 - Math.max(0, seller.length - qs - 2) * 5));
  const first = seller[0]?.text ?? '';
  const lastBuyer = [...log].reverse().find((l) => l.who === 'buyer')?.text ?? '';
  return {
    headline: qs >= 3 ? 'Asked your way in' : 'Talked past the opening',
    score: base,
    outcome: seller.length >= 6 ? 'next step booked' : 'do nothing',
    process: qs >= 3 ? 'good process' : 'mixed process',
    stages: drill.stages.map((k, i) => ({ key: k, score: Math.max(10, Math.min(95, base + (i % 2 ? -8 : 6))) })),
    strength: { quote: first, why: 'You opened with a reason, not a pitch. (Demo scoring.)' },
    fixes: [
      {
        quote: seller[seller.length - 1]?.text ?? first,
        why: 'Answer the concern under the objection before you argue the point.',
        principle: 'Acknowledge, ask, answer',
        better: 'That makes sense. When you say it went badly last time, what happened?',
      },
    ],
    trust_ok: true,
    trust_note: 'No pressure, no invented facts.',
    found: { target: false, walk_away: false, alternative: qs >= 2, deadline: false, real_concern: qs >= 4 },
    redo: { buyer_line: lastBuyer || LINES[3], why: 'The real concern was on the table and you moved on.' },
    plan: 'If a buyer mentions a past bad experience, then I ask what happened before I say anything about us.',
    next_drill: 'stall',
    next_why: `${buyer.name} stalled and you had no small, safe next step ready.`,
  };
}

export async function judgeRedo(attempt: string): Promise<RedoResult> {
  await wait(800);
  const asks = attempt.includes('?');
  return {
    verdict: asks ? 'Closer' : 'Missed',
    why: asks ? 'You asked before you answered. Now reuse their exact words.' : 'You answered without finding out what they meant.',
    model: 'That sounds like it cost you. What happened, and what would need to be different this time?',
  };
}
