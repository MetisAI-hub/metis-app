// The Metis playbook: the single source the app coaches from.
// Ported from the approved prototype (project files: metis-app/index.html).

export type StageKey = "prep" | "open" | "diag" | "reframe" | "prove" | "agree" | "exam";

export type Stage = { key: StageKey; greek: string; name: string; goal: string; moves: string[]; flags: string[]; line: string; watch: string; source: string };
export type Principle = { text: string; source: string };
export type Mindset = { name: string; how: string; evidence: string };

export const STAGES: Stage[] = [
  {
    "key": "prep",
    "greek": "Paraskeuē",
    "name": "Prepare",
    "goal": "Walk in knowing your goal, your walk-away and the worst objection.",
    "moves": [
      "Research one trigger and lead with it, not with yourself.",
      "Know your target, walk-away and three things to trade.",
      "List the hardest objections and plan the answers first."
    ],
    "flags": [
      "No goal for the call",
      "No planned next step",
      "Generic opener"
    ],
    "line": "\"I saw you just opened a second site. That usually means the rostering breaks first. Is that happening?\"",
    "watch": "Is there a goal and a planned next step?",
    "source": "Sun Tzu, Voss, Getting to Yes, Stoic premeditation"
  },
  {
    "key": "open",
    "greek": "Archē",
    "name": "Open",
    "goal": "Trust and permission to ask questions in the first two minutes.",
    "moves": [
      "Give context and a reason. Never \"is this a bad time?\"",
      "Warm first, competent second.",
      "Set an up-front agenda that makes \"no\" an acceptable answer."
    ],
    "flags": [
      "Small talk on a cold call",
      "Rushing to the pitch",
      "Talking about your company first"
    ],
    "line": "\"I'll be upfront, this is a cold call. Can I take 30 seconds to say why, and you tell me if it's worth a chat?\"",
    "watch": "Pace, context, whether you asked permission.",
    "source": "Carnegie, Sandler, Cold Calling Sucks, Gong opener data"
  },
  {
    "key": "diag",
    "greek": "Diagnōsis",
    "name": "Diagnose",
    "goal": "A clear, costed gap between today and the future they want, owned by the buyer.",
    "moves": [
      "Ask open questions, then follow up using their own words.",
      "Find current state, problem, impact, root cause, future state.",
      "Make the cost of the gap real. Find who else decides."
    ],
    "flags": [
      "Surface questions only",
      "No numbers",
      "Pitching before the problem is agreed",
      "Long monologues"
    ],
    "line": "\"If nothing changes here for the next 12 months, what does that cost you?\"",
    "watch": "Follow-up questions, talk share against your own best calls, monologues.",
    "source": "Socrates, Gap Selling, SPIN, MEDDICC, Harvard question research"
  },
  {
    "key": "reframe",
    "greek": "Metanoia",
    "name": "Reframe",
    "goal": "Teach them something about their problem they did not know.",
    "moves": [
      "Share a commercial insight that reframes the problem.",
      "Position against the right alternative, including doing nothing.",
      "Make the cost of waiting feel like the risky choice."
    ],
    "flags": [
      "Agreeing with their diagnosis",
      "Feature dumping",
      "Attacking the competitor"
    ],
    "line": "\"Most teams your size think the problem is X. What we usually find is Y. Does that match what you're seeing?\"",
    "watch": "Whether you taught or just agreed.",
    "source": "The Challenger Sale, Liddell Hart, Obviously Awesome"
  },
  {
    "key": "prove",
    "greek": "Pistis",
    "name": "Prove",
    "goal": "Belief, earned with character, feeling and reasoning.",
    "moves": [
      "One short story from a similar customer, not a feature list.",
      "Be open about weaknesses. It buys belief.",
      "Handle objections: acknowledge, ask one question, then answer the real concern."
    ],
    "flags": [
      "Arguing in your first sentence",
      "Claims you cannot back",
      "Instant discounting"
    ],
    "line": "\"That's fair. When you say it's too expensive, is it the total, or that you're not sure it'll pay back?\"",
    "watch": "Proof matched to what they said, objections acknowledged before answered.",
    "source": "Aristotle's Rhetoric, Influence, The Transparency Sale, Blount, Voss"
  },
  {
    "key": "agree",
    "greek": "Homologia",
    "name": "Agree",
    "goal": "A clear, dated commitment both sides feel good about.",
    "moves": [
      "Ask directly, then be quiet.",
      "Anchor with a precise number and a reason. Trade, never give.",
      "Take risk off the table: pilot, guarantee, staged start. Book a dated next step."
    ],
    "flags": [
      "No ask",
      "Vague next steps",
      "Concessions with nothing back",
      "False urgency"
    ],
    "line": "\"Based on what you've told me, it sounds like a fit. Shall we pencil in the start for the 1st?\"",
    "watch": "Ask made, concessions traded, next step dated and owned.",
    "source": "The JOLT Effect, Voss, Galinsky, Sun Tzu's golden bridge"
  },
  {
    "key": "exam",
    "greek": "Exetasis",
    "name": "Examine",
    "goal": "An honest review that turns your weak spot into the next drill.",
    "moves": [
      "What did I intend, what happened, why?",
      "One thing to keep, one thing to change.",
      "Judge the process, not just the result."
    ],
    "flags": [
      "Blaming luck",
      "\"I always…\" thinking",
      "Skipping the review"
    ],
    "line": "\"Good process, bad luck. Same again tomorrow, with one change.\"",
    "watch": "Review sets the next Agon drill.",
    "source": "Seneca, Socrates' examined life, Ericsson"
  }
];

export const PRINCIPLES: Principle[] = [
  {
    "text": "The buyer buys a change, not a product. Find the gap and make it feel real.",
    "source": "Gap Selling, The Challenger Sale"
  },
  {
    "text": "Diagnose before you prescribe. Questions earn the right to pitch.",
    "source": "Gap Selling, MEDDICC"
  },
  {
    "text": "Emotion decides, logic justifies. Speak to both, in that order.",
    "source": "Thinking, Fast and Slow"
  },
  {
    "text": "Never make the buyer feel stupid, cornered or small. Let them own the conclusion.",
    "source": "How to Win Friends, The Laws of Human Nature"
  },
  {
    "text": "Listen more than you talk. Attention is the strongest rapport.",
    "source": "Listen Like You Mean It"
  },
  {
    "text": "Teach something new. Reframing beats agreeing.",
    "source": "The Challenger Sale"
  },
  {
    "text": "Position against the right alternative. Value is always relative.",
    "source": "Obviously Awesome"
  },
  {
    "text": "Hold frame calmly. Whoever needs the deal least controls the room.",
    "source": "Pitch Anything, the Stoics"
  },
  {
    "text": "Use the levers of influence honestly, to help a good decision, never to trick.",
    "source": "Influence"
  },
  {
    "text": "Make the next step small and specific. Small, dated commitments compound.",
    "source": "Atomic Habits"
  },
  {
    "text": "Pipeline is a habit, not a mood.",
    "source": "Fanatical Prospecting"
  },
  {
    "text": "Control the controllable. Judge yourself on effort, prep and response.",
    "source": "The Inner Game of Tennis, Epictetus"
  },
  {
    "text": "Be the most valuable minute of their buying journey.",
    "source": "Gartner, RAIN Group"
  },
  {
    "text": "Build decision confidence, not pressure. Take risk off the table.",
    "source": "The JOLT Effect, Gartner"
  },
  {
    "text": "Multi-thread every important deal.",
    "source": "Gong"
  },
  {
    "text": "Stay steady under pressure. Same pace, a pause after every objection.",
    "source": "Gong"
  },
  {
    "text": "Sell well in every channel.",
    "source": "McKinsey"
  },
  {
    "text": "Practise out loud every day.",
    "source": "Ericsson, Andy Elliott"
  },
  {
    "text": "Never argue in your first sentence. Acknowledge, ask, then answer.",
    "source": "Blount, Voss, Hormozi"
  },
  {
    "text": "Coach behaviours, never personality.",
    "source": "Verbeke meta-analysis"
  },
  {
    "text": "Measure behaviour and timing, never feelings or lies.",
    "source": "Voice and emotion research"
  },
  {
    "text": "Know your numbers before you negotiate: target, walk-away, trades.",
    "source": "Galinsky and Mussweiler"
  }
];

export const MINDSET: Mindset[] = [
  {
    "name": "If-then plans",
    "how": "\"If it's 8:30, then I dial 10 before email.\"",
    "evidence": "Strong evidence"
  },
  {
    "name": "Expecting the worst",
    "how": "Before a call, list the three hardest objections and plan the answers.",
    "evidence": "Strong evidence"
  },
  {
    "name": "Evening review",
    "how": "What went well, what would I change, what is tomorrow's one focus.",
    "evidence": "Strong evidence"
  },
  {
    "name": "Cue words",
    "how": "Pick one, like \"ask, then pause\". Rehearse it in Agon, see it in Live.",
    "evidence": "Mixed to strong"
  },
  {
    "name": "Nerves as readiness",
    "how": "Your heart rate is your body getting ready. Use it.",
    "evidence": "Mixed"
  },
  {
    "name": "Reframing a loss",
    "how": "Swap \"I always\" for a specific, temporary, fair explanation.",
    "evidence": "Mixed"
  },
  {
    "name": "What's up to me",
    "how": "Set goals on effort, preparation and questions, never the outcome.",
    "evidence": "Mixed"
  },
  {
    "name": "Decision log",
    "how": "Weekly: which good decisions didn't pay off, which bad ones did.",
    "evidence": "Mixed"
  },
  {
    "name": "Switching off",
    "how": "Rest days count. Notifications are capped.",
    "evidence": "Mixed"
  }
];

export const NEVER: string[] = [
  "States a fact you haven't supplied: prices, stock, deadlines, results or competitor claims.",
  "Suggests false urgency, false scarcity, or pushing after a clear no.",
  "Works on a buyer's vulnerability. It switches to care mode instead.",
  "Discourages reading the contract, taking advice, talking to family or a cooling-off right.",
  "Labels a buyer's emotions, stress or honesty.",
  "Teaches debunked ideas: \"7% is words\", eye-movement tells, power posing, yes-ladders.",
  "Hides that AI is listening."
];

export const stageByKey = (k: StageKey) => STAGES.find((s) => s.key === k)!;
