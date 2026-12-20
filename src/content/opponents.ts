// Opponents: buyer types you can pick on the fight card. Each one fights a
// different way, and each one is beaten the same way: score 70 or more against
// them. The words that shape the buyer live on the coach (the server); the app
// only sends the id.
export type OpponentId = 'talker' | 'clock' | 'skeptic' | 'vault' | 'shark' | 'expert';

export type Opponent = {
  id: OpponentId;
  name: string;
  /** What it feels like across the table. */
  line: string;
  /** How they fight, and what beats them. */
  hint: string;
  /** Rank index (see lib/rank) that opens this opponent. */
  rank: number;
};

/** Score needed to beat an opponent. */
export const OPPONENT_BAR = 70;

export const OPPONENTS: Opponent[] = [
  { id: 'talker', name: 'The Talker', line: 'Lovely chat. No decision.', hint: 'Warm, chatty and all over the place. Bring them back and get one small, dated next step.', rank: 0 },
  { id: 'clock', name: 'The Clock', line: 'Two minutes. Go.', hint: 'No time and says so. Give a sharp reason for calling and ask one good question to earn more.', rank: 0 },
  { id: 'skeptic', name: 'The Skeptic', line: 'Heard it all before.', hint: 'Burned last time and doubts every claim. Stop claiming. Ask what went wrong.', rank: 1 },
  { id: 'vault', name: 'The Vault', line: 'Gives you nothing.', hint: 'Short, flat answers. Only follow-up questions that reuse their own words open them up.', rank: 1 },
  { id: 'shark', name: 'The Shark', line: 'Goes straight for your price.', hint: 'Flinches, asks for a discount, then goes quiet. Hold your number with a reason. Trade, never give.', rank: 2 },
  { id: 'expert', name: 'The Expert', line: 'Knows more than you think.', hint: 'Corrects loose claims and tests you. Never bluff. Ask about their situation, not your product.', rank: 3 },
];

export const opponentById = (id?: string | null) => OPPONENTS.find((o) => o.id === id);
