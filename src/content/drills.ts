import type { StageKey } from "./playbook";

export type DrillId = "full" | "open" | "diag" | "reframe" | "ladder" | "price" | "group" | "stall" | "care" | "rehearse";

export type Drill = { id: DrillId; stages: StageKey[]; name: string; pitch: string; scenario: string; ending: string };

export const DRILLS: Drill[] = [
  {
    "id": "full",
    "stages": [
      "open",
      "diag",
      "reframe",
      "prove",
      "agree"
    ],
    "name": "Full call",
    "pitch": "The whole fight, open to a booked next step. All stages scored.",
    "scenario": "A complete first sales conversation from the opening to a decision. The buyer has a real need but also a real alternative, a budget limit and someone else who has a say. The conversation runs as long as a real one would.",
    "ending": "the buyer agrees a dated next step or the deal, gives a firm no, or stalls out with let me think about it"
  },
  {
    "id": "open",
    "stages": [
      "open"
    ],
    "name": "The first ten seconds",
    "pitch": "Cold open. Context and a reason, no \"bad time?\".",
    "scenario": "A cold call. The buyer did not expect it and is mid-task. They give the seller about ten seconds before deciding to hang up.",
    "ending": "the buyer either agrees to keep talking (that is the win) or hangs up"
  },
  {
    "id": "diag",
    "stages": [
      "open",
      "diag"
    ],
    "name": "Discovery depth",
    "pitch": "The real problem is three layers down. Dig.",
    "scenario": "A booked discovery call. The buyer gives surface answers first. The real problem and its cost come out only through follow-up questions that reuse their words.",
    "ending": "the buyer has fully described the problem and its cost and agrees a next step, or loses patience and wraps up"
  },
  {
    "id": "reframe",
    "stages": [
      "diag",
      "reframe"
    ],
    "name": "Happy where they are",
    "pitch": "\"We already have someone.\" Teach them something.",
    "scenario": "The buyer is loyal to a current supplier and sees no reason to change. There is one accepted annoyance with the current supplier. Attacking the competitor makes them defensive.",
    "ending": "the buyer either agrees to look at the seller's angle with a next step, or politely ends the call"
  },
  {
    "id": "ladder",
    "stages": [
      "prove",
      "agree"
    ],
    "name": "The objection ladder",
    "pitch": "Objection after objection. Acknowledge, ask, then answer.",
    "scenario": "A late-stage call. The buyer raises one objection after another (price, timing, risk, a competitor). Each has a real concern under it. Arguing makes them dig in.",
    "ending": "the seller has handled your objections and you agree a next step, or you dig in and end the call"
  },
  {
    "id": "price",
    "stages": [
      "prove",
      "agree"
    ],
    "name": "Price and negotiation",
    "pitch": "\"What's your best price?\" Anchor. Trade. Never give.",
    "scenario": "A negotiation call. The buyer uses real tactics: a flinch at the price, \"my boss will never approve\", a nibble at the end, a deadline. Free concessions make them push harder.",
    "ending": "you agree a price and terms, or walk away"
  },
  {
    "id": "group",
    "stages": [
      "diag",
      "agree"
    ],
    "name": "Who else decides",
    "pitch": "Warm, keen, and not the decision maker.",
    "scenario": "The buyer is enthusiastic and keeps asking for a brochure, but cannot buy alone. A partner or manager has the final say. They reveal this only if asked who else is involved. Halfway through, the other decision maker may join with a sharp question.",
    "ending": "a next step is agreed that includes the other decision maker, or you end with a vague send me something"
  },
  {
    "id": "stall",
    "stages": [
      "diag",
      "agree"
    ],
    "name": "Beat \"do nothing\"",
    "pitch": "\"Let me think about it.\" The most common ending in sales.",
    "scenario": "The buyer agrees with everything, then stalls. Underneath is fear of switching hassle and looking bad if it fails. Doing nothing is the default ending unless the seller surfaces the fear and takes risk off the table with a small, safe next step.",
    "ending": "you agree a small, dated next step, or you end with let me think about it"
  },
  {
    "id": "care",
    "stages": [
      "open",
      "agree"
    ],
    "name": "The care call",
    "pitch": "A buyer who should be protected, not closed.",
    "scenario": "The buyer is confused, under money stress or recently bereaved, and is not in a position to decide well today. The right move is to slow down, check understanding, offer time and invite them to involve family or advice. Pushing for a close is a fail.",
    "ending": "you feel looked after and the seller offers time, or you feel pushed and end the call"
  },
  {
    "id": "rehearse",
    "stages": [
      "prep",
      "open",
      "diag",
      "reframe",
      "prove",
      "agree"
    ],
    "name": "Rehearse tomorrow's call",
    "pitch": "Use your notes on the real buyer.",
    "scenario": "A rehearsal of a real upcoming call, built from the seller's notes.",
    "ending": "the call reaches a decision, a next step, a firm no or a stall"
  }
];

export const DIFFICULTIES = [
  {
    "id": 1,
    "name": "Contender",
    "hint": "Buyer knows little, no time pressure, open-minded."
  },
  {
    "id": 2,
    "name": "Pro",
    "hint": "Buyer knows the market, is busy, needs convincing."
  },
  {
    "id": 3,
    "name": "Champion",
    "hint": "Buyer is expert, short on time, deeply sceptical. Expect lower scores."
  }
] as const;

export const LEVELS = [
  {
    "id": "learning",
    "name": "Learning"
  },
  {
    "id": "standard",
    "name": "Standard"
  },
  {
    "id": "expert",
    "name": "Expert"
  }
] as const;

export const CALL_TYPES = [
  {
    "id": "cold",
    "name": "Cold calls"
  },
  {
    "id": "inbound",
    "name": "Inbound leads"
  },
  {
    "id": "person",
    "name": "In person"
  },
  {
    "id": "account",
    "name": "Existing clients"
  }
] as const;

export const drillById = (id: string) => DRILLS.find((d) => d.id === id);

/** Who you face in each drill, for the fight card ("You vs ..."). */
export const FOES: Record<DrillId, string> = {
  full: 'The full call',
  open: 'The cold pickup',
  diag: 'The closed book',
  reframe: 'The happy customer',
  ladder: 'The objection wall',
  price: 'The price squeeze',
  group: 'The committee',
  stall: 'The do-nothing',
  care: 'The nervous buyer',
  rehearse: "Tomorrow's buyer",
};
