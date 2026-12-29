// Metis coach: the only code that talks to Claude. The phone app never holds
// an API key; it calls this Supabase Edge Function, which holds the key as a
// secret (ANTHROPIC_API_KEY) and builds every prompt from the Metis playbook.
//
// Actions: "buyer" (build a hidden buyer card), "turn" (the buyer's next line),
// "verdict" (score a round), "redo" (judge a second attempt at one moment),
// "hear"/"speak" (Deepgram voice), "delete" (delete the caller's account).
//
// Every call except the voice check needs a signed-in rep (their access token
// in the Authorization header) and is counted against a daily limit, kept in
// the "usage" table by the bump_usage database function (supabase/setup.sql).
// A scored round or re-do also earns Ladder points (ladder_add in setup.sql).
// TODO (paywall step): also check the rep's subscription.

import Anthropic from 'npm:@anthropic-ai/sdk@1.23.0';
import { betaZodOutputFormat } from 'npm:@anthropic-ai/sdk@1.23.0/helpers/beta/zod';
import { createClient } from 'npm:@supabase/supabase-js@2.120.1';
import { z } from 'npm:zod@4.6.7';

// Sonnet 5.5 plays the buyer and judges the round, per the Metis tech plan.
const MODEL = 'claude-sonnet-5-5';
// The buyer's spoken line has to come back fast, so Haiku plays the buyer during
// a round. Sonnet still builds the buyer card and judges the round. The secret
// METIS_BUYER_MODEL can switch the buyer back (claude-sonnet-5-5) without a code change.
const BUYER_MODEL = Deno.env.get('METIS_BUYER_MODEL')?.trim() || 'claude-haiku-5-5';
// If Sonnet declines a request, the API retries it on a suitable model in the same call.
const BETAS = ['server-side-fallback-2026-07-01'];

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from the function's secrets

// Supabase fills in SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY for every Edge Function.
const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Daily limits per rep (Melbourne days). A round is one new buyer; calls are every
// coach call (buyer lines, voice, verdicts, re-dos). Change them with the secrets
// METIS_DAILY_ROUNDS and METIS_DAILY_CALLS, no redeploy needed.
const DAILY_ROUNDS = Number(Deno.env.get('METIS_DAILY_ROUNDS')) || 10;
const DAILY_CALLS = Number(Deno.env.get('METIS_DAILY_CALLS')) || 600;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

/* ---------- input limits (cost guards) ---------- */

const str = (max: number) => z.string().max(max);
const Profile = z.object({
  sell: str(300),
  who: str(300),
  call: str(40),
  level: z.enum(['learning', 'standard', 'expert']),
});
const Drill = z.object({
  id: str(40),
  name: str(80),
  scenario: str(1200),
  ending: str(400),
  stages: z.array(z.object({ key: str(20), name: str(40), goal: str(300), watch: str(300) })).max(7),
});
const Line = z.object({ who: z.enum(['buyer', 'seller']), text: str(1500) });
const BuyerCard = z.object({
  name: z.string(),
  role: z.string(),
  company: z.string(),
  situation: z.string(),
  real_concern: z.string(),
  layer: z.string(),
  target: z.string(),
  walk_away: z.string(),
  alternative: z.string(),
  deadline: z.string(),
  decision_group: z.string(),
  tactic: z.string(),
  voice: z.enum(['feminine', 'masculine']),
});
const Difficulty = z.union([z.literal(1), z.literal(2), z.literal(3)]);

// Opponents: buyer types the rep can pick on the fight card. The phone sends only
// the id; the words that shape the buyer live here, so nothing typed on a phone
// can reach the prompt. Firm and difficult, never rude.
const PERSONAS = {
  talker:
    'The Talker. Warm, chatty and easily sidetracked. Enjoys the conversation, tells small stories, agrees pleasantly with most things and avoids committing to anything specific. Commits only when the seller politely brings them back and asks for one small, dated next step.',
  clock:
    'The Clock. Extremely short on time and says so at the start. Cuts off long answers and will end the call if the first minute is wasted. A sharp reason for calling and one good question earns more time.',
  skeptic:
    'The Skeptic. Was burned by a similar purchase before and doubts every claim. Asks "how do you know?" and wants proof. Softens only when the seller asks what went wrong last time and stops making claims.',
  vault:
    'The Vault. Gives short, flat answers and volunteers nothing. Opens up only to specific follow-up questions that reuse their own words; generic questions get generic answers.',
  shark:
    'The Shark. A hard, professional negotiator. Raises price early, flinches at the first number, asks for a discount, mentions a cheaper option and then goes quiet. Respects a seller who holds their price with a reason and trades instead of giving.',
  expert:
    'The Expert. Knows this kind of product well, uses the right terms, corrects loose claims and tests the seller with one pointed question. Respects honesty ("I don\'t know, I\'ll find out") and good questions about their own situation; bluffing loses them.',
} as const;
const Persona = z.enum(Object.keys(PERSONAS) as [keyof typeof PERSONAS, ...(keyof typeof PERSONAS)[]]);
// The card as the phone sends it back: the buyer Claude built, plus the opponent picked.
const BuyerIn = BuyerCard.extend({ persona: Persona.optional() });
const personaLine = (b: { persona?: keyof typeof PERSONAS }) =>
  b.persona ? `\nYour type, which shapes how you act for the whole call: ${PERSONAS[b.persona]} Stay civil: difficult, never rude.` : '';

// Deepgram Aura-2 voices the buyer can speak with (Australian and British first).
const VOICES = [
  'aura-2-theia-en',
  'aura-2-hyperion-en',
  'aura-2-pandora-en',
  'aura-2-draco-en',
  'aura-2-thalia-en',
  'aura-2-helena-en',
  'aura-2-orion-en',
  'aura-2-arcas-en',
] as const;

const Req = z.discriminatedUnion('action', [
  z.object({ action: z.literal('speak'), text: str(1200), voice: z.enum(VOICES) }),
  z.object({ action: z.literal('hear'), audio: str(6_000_000), mime: z.enum(['audio/mp4', 'audio/webm', 'audio/wav']) }),
  z.object({ action: z.literal('delete') }),
  z.object({ action: z.literal('buyer'), profile: Profile, drill: Drill, notes: str(1500).optional(), persona: Persona.optional() }),
  z.object({
    action: z.literal('turn'),
    profile: Profile,
    drill: Drill,
    difficulty: Difficulty,
    buyer: BuyerIn,
    log: z.array(Line).max(80),
    // Fast path for spoken rounds: the rep's recording comes with the turn and the
    // buyer's voice goes back with the reply, so one call does hear, think and speak.
    audio: str(6_000_000).optional(),
    mime: z.enum(['audio/mp4', 'audio/webm', 'audio/wav']).optional(),
    voice: z.enum(VOICES).optional(),
    // Newer apps: send the reply sentence by sentence as it is made (see liveTurn).
    stream: z.boolean().optional(),
    // With stream: the app can play WAV, so the voice comes in short pieces as it is made.
    wav: z.boolean().optional(),
  }),
  z.object({
    action: z.literal('verdict'),
    profile: Profile,
    drill: Drill,
    difficulty: Difficulty,
    buyer: BuyerIn,
    log: z.array(Line).min(1).max(80),
    drillIds: z.array(str(40)).max(20),
  }),
  z.object({
    action: z.literal('redo'),
    profile: Profile,
    buyer: BuyerIn,
    buyerLine: str(1500),
    attempt: str(1500),
  }),
]);

/* ---------- shared prompt pieces ---------- */

const LAW =
  "Never invent facts about the seller's product, prices, stock, deadlines, results or competitors; only use facts the seller has supplied. Never suggest false urgency, pressure after a no, or working on a buyer's vulnerability. Coach behaviours, never personality, emotions or honesty. Use Australian English.";

const DIFF = [
  'Knowledge: little. Time pressure: none. Scepticism: low.',
  'Knowledge: knows the market. Time pressure: busy. Scepticism: needs convincing.',
  'Knowledge: expert, has seen every pitch. Time pressure: high. Scepticism: high.',
];
const DIFF_NAME = ['Contender', 'Pro', 'Champion'];

const who = (p: z.infer<typeof Profile>) =>
  `The seller sells: ${p.sell || 'unspecified'}. They sell to: ${p.who || 'unspecified'}. Most calls: ${p.call || 'unspecified'}.`;

const transcript = (log: z.infer<typeof Line>[]) =>
  log.map((m) => (m.who === 'buyer' ? 'BUYER: ' : 'SELLER: ') + m.text).join('\n');

/* ---------- Claude calls ---------- */

class Refused extends Error {}

async function json<T extends z.ZodType>(schema: T, prompt: string, effort: 'low' | 'medium' | 'high') {
  const res = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    betas: BETAS,
    fallbacks: 'default',
    output_config: { effort, format: betaZodOutputFormat(schema) },
    messages: [{ role: 'user', content: prompt }],
  });
  if (res.stop_reason === 'refusal') throw new Refused();
  if (!res.parsed_output) throw new Error('No structured output');
  return res.parsed_output as z.infer<T>;
}

function buyerSystem(r: Extract<z.infer<typeof Req>, { action: 'turn' }>) {
  return `You are role-playing a BUYER in a sales practice round. ${who(r.profile)}
Scenario: ${r.drill.scenario}
Your hidden card (never state these outright; reveal a piece only when the seller earns it with a good question): ${JSON.stringify(r.buyer)}
Difficulty sets your knowledge, time and scepticism, never rudeness: ${DIFF[r.difficulty - 1]}${personaLine(r.buyer)}
How you behave, like a real person: you warm up to follow-up questions that reuse your words and to a calm, unhurried seller. You close up under pressure, early pitching, long monologues and arguing. You say yes quickly when you mean it; when you mean no, you hedge slowly ("well... I'd have to...") so the seller can learn to hear hesitation. If the seller never surfaces your real concern or takes risk off the table, the most likely ending is doing nothing ("let me think about it"). If they earn it, agree to a concrete, dated next step. Never go below your walk-away.
Speak like a real person on the phone: usually one short sentence, sometimes two, under 20 words in all. Only when the seller asks a good open question may you run to 35 words. No lists, no stage directions, no quotation marks. Never coach the seller. Never mention practice or AI.
There is no time limit. Let the conversation run as long as a real one would, at a natural pace. End it only when it would really end: ${r.drill.ending}. When your line ends the conversation, put [END] at the very end of that line. Never end it just because a few turns have passed.`;
}

type Turn = Extract<z.infer<typeof Req>, { action: 'turn' }>;
type BuyerInput = { system: Anthropic.Beta.BetaTextBlockParam[]; messages: Anthropic.Beta.BetaMessageParam[] };

/** One buyer line. Thinking stays off: a spoken line needs no deep reasoning, and speed matters. */
function lineParams(model: string, input: BuyerInput) {
  const sonnet = model.startsWith('claude-sonnet');
  return {
    model,
    max_tokens: 400,
    // Sonnet: a declined request is retried on a suitable model in the same call.
    ...(sonnet ? { betas: BETAS, fallbacks: 'default' as const } : {}),
    thinking: sonnet ? { type: 'between_tools' as const } : { type: 'disabled' as const },
    output_config: { effort: 'low' as const },
    ...input,
  };
}
const buyerLine = (model: string, input: BuyerInput) => client.beta.messages.create(lineParams(model, input));

const textOf = (res: Anthropic.Beta.BetaMessage) => res.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join(' ');
/** What the buyer says out loud: no name tag, no [END] marker, no stage directions. */
const spoken = (text: string) =>
  text.replace(/^\s*BUYER:\s*/i, '').replace(/\[END\]/gi, '').replace(/\*[^*]+\*/g, '').trim();
const isEnd = (text: string, r: Turn) => /\[END\]/i.test(text) || r.log.length >= 79;

function buyerInput(r: Turn): BuyerInput {
  // The buyer is the assistant, the seller is the user. The call opens with a
  // stage cue so the buyer can answer first.
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    { role: 'user', content: '(The phone rings or the meeting starts. Answer in character with one short line.)' },
  ];
  for (const m of r.log) {
    const role = m.who === 'buyer' ? 'assistant' : 'user';
    const last = messages[messages.length - 1];
    if (last.role === role) last.content = `${last.content}\n${m.text}`;
    else messages.push({ role, content: m.text });
  }
  if (messages[messages.length - 1].role === 'assistant') {
    messages.push({ role: 'user', content: '(silence)' });
  }
  // The character prompt is the same for every turn of a round, so cache it.
  return { system: [{ type: 'text', text: buyerSystem(r), cache_control: { type: 'ephemeral' } }], messages };
}

async function buyerTurn(r: Turn) {
  const input = buyerInput(r);
  let res: Anthropic.Beta.BetaMessage;
  if (BUYER_MODEL === MODEL) {
    res = await buyerLine(MODEL, input);
  } else {
    // Haiku has no server-side fallback, so a refusal or an error there gets one try on Sonnet.
    try {
      res = await buyerLine(BUYER_MODEL, input);
      if (res.stop_reason === 'refusal') res = await buyerLine(MODEL, input);
    } catch (e) {
      console.error('fast buyer failed, trying Sonnet', e instanceof Anthropic.APIError ? e.status : e);
      res = await buyerLine(MODEL, input);
    }
  }
  if (res.stop_reason === 'refusal') throw new Refused();
  const text = textOf(res);
  return { text: spoken(text), ended: isEnd(text, r) };
}

/** Cut finished sentences off the front of text that is still being written. */
function takeSentences(text: string): { ready: string[]; rest: string } {
  const ready: string[] = [];
  let from = 0;
  for (const m of text.matchAll(/[.!?]+["'”’)]*\s+/g)) {
    const to = m.index + m[0].length;
    const piece = text.slice(from, to);
    const flat = spoken(piece);
    // Not a full stop: "well... I'd", "Mr. Lee", a lone "Yeah.", or half a stage direction or [END].
    if (/(\.\.|\b(Mr|Mrs|Ms|Dr|St|vs|approx|e\.g|i\.e)\.)["'”’)]*$/i.test(flat) || flat.length < 8) continue;
    if ((piece.split('*').length - 1) % 2 || piece.lastIndexOf('[') > piece.lastIndexOf(']')) continue;
    ready.push(piece);
    from = to;
  }
  return { ready, rest: text.slice(from) };
}

/**
 * The buyer's line, handed over a sentence at a time while Claude is still writing,
 * so the voice for the first sentence starts being made straight away.
 */
async function buyerTurnLive(r: Turn, say: (sentence: string) => void, signal: AbortSignal) {
  const input = buyerInput(r);
  const said: string[] = [];
  const give = (piece: string) => {
    const line = spoken(piece);
    if (!line) return;
    said.push(line);
    say(line);
  };
  let all = '';
  let rest = '';
  let done = false;
  if (BUYER_MODEL !== MODEL) {
    try {
      const events = await client.beta.messages.create({ ...lineParams(BUYER_MODEL, input), stream: true }, { signal });
      let refused = false;
      for await (const e of events) {
        if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') {
          all += e.delta.text;
          const cut = takeSentences(rest + e.delta.text);
          rest = cut.rest;
          cut.ready.forEach(give);
        } else if (e.type === 'message_delta' && e.delta.stop_reason === 'refusal') refused = true;
      }
      if (!refused) {
        give(rest);
        done = said.length > 0 || /\[END\]/i.test(all);
      }
    } catch (e) {
      if (signal.aborted) throw e;
      console.error('fast buyer failed', e instanceof Anthropic.APIError ? e.status : e);
    }
    // Cut off part way: what was already said stands as the line.
    if (!done && said.length) done = true;
  }
  if (!done) {
    // Nothing was said yet (refusal, error, or Sonnet is set as the buyer): one try on Sonnet, whole line at once.
    const res = await buyerLine(MODEL, input);
    if (res.stop_reason === 'refusal') throw new Refused();
    all = textOf(res);
    const cut = takeSentences(all);
    [...cut.ready, cut.rest].forEach(give);
  }
  return { text: said.join(' '), ended: isEnd(all, r) };
}

function verdictPrompt(r: Extract<z.infer<typeof Req>, { action: 'verdict' }>, nFix: number) {
  const stages = r.drill.stages.map((s) => `${s.key} (${s.name}: ${s.goal} Watch: ${s.watch})`).join('; ');
  return `You are Metis, a blunt but fair sales coach with a corner-man voice: short, direct, never cruel. Score the SELLER in this practice round against the Metis method.
${who(r.profile)} Drill: ${r.drill.name}: ${r.drill.scenario} Difficulty: ${DIFF_NAME[r.difficulty - 1]}.
The buyer's hidden card: ${JSON.stringify(r.buyer)}${r.buyer.persona ? `\nThe buyer was asked to play a hard type: ${PERSONAS[r.buyer.persona]} Judge how the seller handled that type.` : ''}
Transcript:
${transcript(r.log)}

Score only these stages, 0-100, on behaviours with evidence: ${stages}.
Rules from the Metis playbook: diagnose before you prescribe; follow-up questions that reuse the buyer's words count most; never argue in the first sentence of an objection answer; anchor with a reason and trade, never give; book a specific, dated next step; no false urgency or pressure after a no; a vulnerable buyer needs care, not a close. Score behaviours, never personality, and never the buyer's emotions. Judge process separately from outcome. If the round was very short, say so and score low. Quote the seller exactly.
${LAW}
Fields: headline is max 6 words, fight-result style. score is 0-100 overall. stages has one entry per stage key listed above. strength quotes the seller's exact words and names the principle in one sentence. fixes has exactly ${nFix} entries, each quoting the seller's exact words, one sentence why, a short principle name, and the better line under 25 words. trust_note is one sentence. found says which hidden items the seller uncovered. redo.buyer_line is the buyer's exact line at the moment the seller lost them. plan is one if-then plan for the week, starting "If". next_drill is one of: ${r.drillIds.join(', ')}. next_why is one sentence.`;
}

const Verdict = z.object({
  headline: z.string(),
  score: z.number(),
  outcome: z.enum(['deal', 'next step booked', 'do nothing', 'lost']),
  process: z.enum(['good process', 'mixed process', 'poor process']),
  stages: z.array(z.object({ key: z.string(), score: z.number() })),
  strength: z.object({ quote: z.string(), why: z.string() }),
  fixes: z.array(z.object({ quote: z.string(), why: z.string(), principle: z.string(), better: z.string() })),
  trust_ok: z.boolean(),
  trust_note: z.string(),
  found: z.object({
    target: z.boolean(),
    walk_away: z.boolean(),
    alternative: z.boolean(),
    deadline: z.boolean(),
    real_concern: z.boolean(),
  }),
  redo: z.object({ buyer_line: z.string(), why: z.string() }),
  plan: z.string(),
  next_drill: z.string(),
  next_why: z.string(),
});

const Redo = z.object({
  verdict: z.enum(['Landed', 'Closer', 'Missed']),
  why: z.string(),
  model: z.string(),
});

/* ---------- handler ---------- */

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

// Trimmed: a key pasted with a stray space or line break breaks the request header.
const dgKey = () => Deno.env.get('DEEPGRAM_API_KEY')?.trim() || '';

const MAX_AUDIO = 4_000_000; // about two minutes of speech at the app's recording settings

/** The signed-in rep making this call, or null. The web player sends the token as ?token=. */
async function caller(req: Request, q?: URLSearchParams): Promise<string | null> {
  const auth = req.headers.get('authorization') ?? '';
  const token = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : q?.get('token') ?? '';
  if (!token) return null;
  // getClaims checks the token's signature locally (no trip to the auth server)
  // when the project uses signing keys, and falls back to asking the server.
  const { data, error } = await admin.auth.getClaims(token);
  return error ? null : (data?.claims?.sub as string | undefined) ?? null;
}

/** Count this call against the rep's day. Returns a response to send back if they are over. */
async function overLimit(uid: string, isRound: boolean): Promise<Response | null> {
  const { data, error } = await admin.rpc('bump_usage', {
    uid,
    is_round: isRound,
    max_rounds: DAILY_ROUNDS,
    max_calls: DAILY_CALLS,
  });
  if (error) {
    // Fail closed: no counting means no Claude. Usually setup.sql has not been run.
    console.error('bump_usage failed (has supabase/setup.sql been run?)', error.message);
    return reply({ error: 'server' }, 500);
  }
  if (data === 'ok') return null;
  return reply({ error: 'limit', which: data }, 429);
}

// Ladder points. A round earns its score, times 1.25 at Pro and 1.5 at Champion.
// A re-do earns a little, more when it lands. Rounds count up to the daily round
// limit and re-dos up to LADDER_REDOS a day, so points can't be farmed.
const LADDER_MULT = [1, 1.25, 1.5];
const LADDER_REDO = { Landed: 15, Closer: 8, Missed: 3 } as const;
const LADDER_REDOS = 10;

/** Add Ladder points for work just scored. Never fails the call: no ladder tables just means no points. */
async function ladderAdd(uid: string, pts: number, isRound: boolean, score: number): Promise<number> {
  const { data, error } = await admin.rpc('ladder_add', {
    uid,
    pts: Math.round(pts),
    is_round: isRound,
    score: Math.round(score),
    max_rounds: DAILY_ROUNDS,
    max_redos: LADDER_REDOS,
  });
  if (error) {
    console.error('ladder_add failed (has the latest supabase/setup.sql been run?)', error.message);
    return 0;
  }
  return typeof data === 'number' ? data : 0;
}

/** A voice failure, turned into the matching response by the handler. */
class VoiceFail extends Error {
  constructor(public res: Response) {
    super('voice');
  }
}

const fromBase64 = (b64: string) => {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
};

/** What went wrong, as the status and body the app understands. */
function problem(e: unknown): Response {
  if (e instanceof VoiceFail) return e.res;
  if (e instanceof Refused) return reply({ error: 'refused' }, 422);
  if (e instanceof Anthropic.RateLimitError) return reply({ error: 'busy' }, 429);
  if (e instanceof Anthropic.APIError) {
    console.error('Claude API error', e.status, e.message);
    return reply({ error: 'upstream' }, 502);
  }
  console.error(e);
  return reply({ error: 'server' }, 500);
}

const toBase64 = (buf: ArrayBuffer) => {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};

// Deepgram's Sydney servers first: same key and price, and far closer to the rep than
// the US ones. Sydney never hands a request on, so if it can't answer, try the main address.
const DG_HOSTS = ['https://api.au.deepgram.com', 'https://api.deepgram.com'];
type DgInfo = { host?: string; first?: number; bytes?: number };

async function deepgram(path: string, contentType: string, body: BodyInit, info?: DgInfo): Promise<Response> {
  let last: Response | undefined;
  for (const host of DG_HOSTS) {
    const t = performance.now();
    // The wait covers the first answer only; a long clip can take its time to arrive.
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await fetch(host + path, {
        method: 'POST',
        headers: { Authorization: `Token ${dgKey()}`, 'Content-Type': contentType },
        body,
        signal: ctrl.signal,
      });
      if (info) {
        info.host = host.includes('.au.') ? 'sydney' : 'main';
        info.first = Math.round(performance.now() - t);
      }
      // 400 means the request itself is wrong, so another server won't help.
      if (res.ok || res.status === 400) return res;
      last = res;
      console.error('Deepgram', host, res.status);
    } catch (e) {
      console.error('Deepgram', host, 'did not answer', e instanceof Error ? e.name : e);
    } finally {
      clearTimeout(timer);
    }
  }
  if (last) return last;
  throw new VoiceFail(reply({ error: 'upstream' }, 502));
}

/** Deepgram Nova-3: the rep's recording to text. */
async function stt(audio: ArrayBuffer, mime: string): Promise<string> {
  const key = dgKey();
  if (!key) throw new VoiceFail(reply({ error: 'voice-off' }, 503));
  if (!audio.byteLength) throw new VoiceFail(reply({ error: 'Bad request' }, 400));
  if (audio.byteLength > MAX_AUDIO) throw new VoiceFail(reply({ error: 'too long' }, 413));
  // mip_opt_out: Deepgram keeps the audio only while it handles the request and does not use it to train its models.
  const res = await deepgram('/v1/listen?model=nova-3&smart_format=true&language=en&mip_opt_out=true', mime, audio);
  if (res.status === 429) throw new VoiceFail(reply({ error: 'busy' }, 429));
  if (!res.ok) {
    console.error('Deepgram error', res.status, await res.text().catch(() => ''));
    throw new VoiceFail(reply({ error: 'upstream', deepgram: res.status }, 502));
  }
  const out = await res.json();
  const text: string = out?.results?.channels?.[0]?.alternatives?.[0]?.transcript ?? '';
  return text.trim();
}

/** Deepgram Aura-2: a buyer line to MP3. */
async function tts(text: string, voice: string, info?: DgInfo): Promise<ArrayBuffer> {
  const key = dgKey();
  if (!key) throw new VoiceFail(reply({ error: 'voice-off' }, 503));
  const path = `/v1/speak?model=${voice}&encoding=mp3&mip_opt_out=true`;
  const res = await deepgram(path, 'application/json', JSON.stringify({ text }), info);
  if (res.status === 429) throw new VoiceFail(reply({ error: 'busy' }, 429));
  if (!res.ok) {
    console.error('Deepgram speak error', res.status, await res.text().catch(() => ''));
    throw new VoiceFail(reply({ error: 'upstream', deepgram: res.status }, 502));
  }
  const mp3 = await res.arrayBuffer();
  if (info) info.bytes = mp3.byteLength;
  return mp3;
}

/* The voice in pieces: Deepgram makes speech about twice as fast as it is spoken, so a
 * whole sentence takes a while. Raw sound is cut at the quiet gaps between words as it
 * arrives, and each piece goes out as its own small WAV file. */
const RATE = 24000; // samples a second, 16-bit mono
const FRAME = RATE / 100; // 10 ms
const GAP = 7; // frames of quiet that count as a gap between words
const QUIET = 250; // average loudness (of 32768) below which a frame is quiet
// Shortest piece worth sending, in frames: small at first to start fast, then bigger to stay ahead.
const PIECES = [60, 90, 140, 200];

function wavOf(pcm: Int16Array): string {
  const out = new Uint8Array(44 + pcm.byteLength);
  const v = new DataView(out.buffer);
  const tag = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  tag(0, 'RIFF');
  v.setUint32(4, 36 + pcm.byteLength, true);
  tag(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true);
  v.setUint32(28, RATE * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  tag(36, 'data');
  v.setUint32(40, pcm.byteLength, true);
  out.set(new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength), 44);
  return toBase64(out.buffer);
}

/** Cuts sound into pieces at quiet gaps while it is still arriving. sent counts the pieces of this sentence so far. */
class Cutter {
  private pcm = new Int16Array(RATE * 4);
  private used = 0;
  private seen = 0; // frames already checked for quiet
  private quiet = 0;
  private loud = false;
  constructor(private sent: { n: number }) {}

  push(samples: Int16Array): Int16Array[] {
    if (this.used + samples.length > this.pcm.length) {
      const bigger = new Int16Array((this.used + samples.length) * 2);
      bigger.set(this.pcm.subarray(0, this.used));
      this.pcm = bigger;
    }
    this.pcm.set(samples, this.used);
    this.used += samples.length;
    const out: Int16Array[] = [];
    while ((this.seen + 1) * FRAME <= this.used) {
      let sum = 0;
      for (let i = this.seen * FRAME; i < (this.seen + 1) * FRAME; i++) sum += Math.abs(this.pcm[i]);
      this.seen++;
      if (sum / FRAME >= QUIET) {
        this.quiet = 0;
        this.loud = true;
        continue;
      }
      this.quiet++;
      // Skip the silence before the first word, keeping a breath of it.
      if (!this.loud) {
        if (this.seen > 3) this.drop(this.seen - 3);
      } else if (this.quiet >= GAP && this.seen - this.quiet >= PIECES[Math.min(this.sent.n, PIECES.length - 1)]) {
        out.push(this.take(this.seen - (GAP >> 1)));
      }
    }
    return out;
  }

  /** Whatever is left once the sentence is complete. */
  rest(): Int16Array[] {
    // Nothing said, or only a sliver of silence after the last cut.
    if (!this.loud || !this.used || (this.quiet >= this.seen && this.seen < 10)) return [];
    this.sent.n++;
    return [this.pcm.slice(0, this.used)];
  }

  private take(frames: number) {
    const piece = this.pcm.slice(0, frames * FRAME);
    this.drop(frames);
    this.sent.n++;
    return piece;
  }

  private drop(frames: number) {
    this.pcm.copyWithin(0, frames * FRAME, this.used);
    this.used -= frames * FRAME;
    this.seen -= frames;
    this.quiet = Math.min(this.quiet, this.seen);
  }
}

/** Deepgram Aura-2: a buyer line as it is made, in WAV pieces (base64). */
async function ttsPieces(text: string, voice: string, sent: { n: number }, piece: (wav: string) => void, info: DgInfo) {
  const path = `/v1/speak?model=${voice}&encoding=linear16&container=none&sample_rate=${RATE}&mip_opt_out=true`;
  const res = await deepgram(path, 'application/json', JSON.stringify({ text }), info);
  if (!res.ok || !res.body) {
    console.error('Deepgram speak error', res.status, await res.text().catch(() => ''));
    throw new VoiceFail(reply({ error: 'upstream', deepgram: res.status }, 502));
  }
  const cutter = new Cutter(sent);
  let odd: Uint8Array<ArrayBuffer> = new Uint8Array(0); // half a sample left over from the last read
  info.bytes = 0;
  for await (const chunk of res.body) {
    info.bytes += chunk.length;
    const all = new Uint8Array(odd.length + chunk.length);
    all.set(odd);
    all.set(chunk, odd.length);
    const even = all.length & ~1;
    odd = all.slice(even);
    if (even) cutter.push(new Int16Array(all.buffer, 0, even / 2)).forEach((p) => piece(wavOf(p)));
  }
  cutter.rest().forEach((p) => piece(wavOf(p)));
}

async function transcribe(audio: ArrayBuffer, mime: string) {
  try {
    return reply({ text: await stt(audio, mime) });
  } catch (e) {
    if (e instanceof VoiceFail) return e.res;
    throw e;
  }
}

async function speak(text: string, voice: string) {
  try {
    const mp3 = await tts(text, voice);
    return new Response(mp3, {
      headers: { ...CORS, 'Content-Type': 'audio/mpeg', 'Content-Length': String(mp3.byteLength), 'Cache-Control': 'no-store' },
    });
  } catch (e) {
    if (e instanceof VoiceFail) return e.res;
    throw e;
  }
}

/**
 * A turn sent back in pieces, one JSON event per line of an event stream:
 *   { t: 'heard', text }          what the rep said
 *   { t: 'say', text, audio? }    one sentence of the buyer's, with its voice (MP3 base64)
 *   { t: 'more', audio }          with wav: the next piece of that sentence's voice (WAV base64)
 *   { t: 'end', text, ended, ms } the whole line
 *   { t: 'error', status, error } it broke before the buyer said anything
 * The phone plays the first sentence while the rest is still being made.
 * The day's limit is checked while Claude writes; no voice is made until it says yes.
 */
function liveTurn(r: Turn, heard: string | undefined, limit: Promise<Response | null>, ms: Record<string, number>, t0: number): Response {
  const stop = new AbortController();
  const enc = new TextEncoder();
  const since = () => Math.round(performance.now() - t0);
  const body = new ReadableStream<Uint8Array>({
    async start(out) {
      const send = (event: object) => {
        if (!stop.signal.aborted) out.enqueue(enc.encode(`data: ${JSON.stringify(event)}\n\n`));
      };
      const clips: DgInfo[] = [];
      // Voices are made side by side but sent in the order they are spoken.
      let queue = Promise.resolve();
      const began = since();
      const allowed = limit.then((over) => {
        over?.json().then((why) => {
          if (stop.signal.aborted) return;
          send({ t: 'error', status: over.status, ...why });
          stop.abort();
          out.close();
        });
        return !over;
      });
      /** One sentence with its voice, whole or in pieces. The voice starts being made now. */
      const voiced = (text: string): (() => Promise<void>) => {
        const clip: DgInfo = {};
        clips.push(clip);
        const failed = (e: unknown) => console.error('voice for turn failed', e instanceof VoiceFail ? e.res.status : e);
        if (!r.voice || !dgKey()) return async () => send({ t: 'say', text });
        const voice = r.voice;
        const sent = { n: clips.length > 1 ? 1 : 0 };
        if (!r.wav) {
          const audio = allowed.then((ok) => (ok ? tts(text, voice, clip).then(toBase64) : undefined)).catch(failed);
          return async () => send({ t: 'say', text, audio: (await audio) ?? undefined });
        }
        // Pieces made before this sentence's turn to speak wait here.
        const waiting: string[] = [];
        let first = true;
        let live = false;
        const pass = (audio: string) => {
          send(first ? { t: 'say', text, audio } : { t: 'more', audio });
          ms.first ??= since();
          first = false;
        };
        const made = allowed
          .then((ok) => (ok ? ttsPieces(text, voice, sent, (p) => (live ? pass(p) : waiting.push(p)), clip) : undefined))
          .catch(failed);
        return async () => {
          live = true;
          waiting.splice(0).forEach(pass);
          await made;
          if (first) send({ t: 'say', text }); // no voice came: the phone reads it out
        };
      };
      try {
        if (heard !== undefined) send({ t: 'heard', text: heard });
        const turn = await buyerTurnLive(
          r,
          (text) => {
            ms.think ??= since() - began;
            const speakIt = voiced(text);
            queue = queue.then(async () => {
              if (!(await allowed)) return;
              await speakIt();
              ms.first ??= since();
            });
          },
          stop.signal,
        );
        await queue;
        ms.total = since();
        console.log('live turn ms', JSON.stringify({ ...ms, model: BUYER_MODEL, chars: turn.text.length, clips, region: Deno.env.get('SB_REGION') }));
        send({ t: 'end', ...turn, ms });
      } catch (e) {
        if (!stop.signal.aborted) {
          const res = problem(e);
          send({ t: 'error', status: res.status, ...(await res.json()) });
        }
      }
      if (!stop.signal.aborted) out.close();
    },
    cancel() {
      stop.abort(); // the phone hung up
    },
  });
  return new Response(body, { headers: { ...CORS, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  // GET: the phone's audio player streams the buyer's voice straight from here.
  // ?voicecheck=1 says whether voice is switched on (204) or not (503).
  if (req.method === 'GET') {
    const q = new URL(req.url).searchParams;
    if (q.has('voicecheck')) return dgKey() ? new Response(null, { status: 204, headers: CORS }) : reply({ error: 'voice-off' }, 503);
    const uid = await caller(req, q);
    if (!uid) return reply({ error: 'signed-out' }, 401);
    const over = await overLimit(uid, false);
    if (over) return over;
    const ok = z.object({ speak: str(1200).min(1), voice: z.enum(VOICES) }).safeParse({ speak: q.get('speak'), voice: q.get('voice') });
    if (!ok.success) return reply({ error: 'Bad request' }, 400);
    return speak(ok.data.speak, ok.data.voice);
  }
  if (req.method !== 'POST') return reply({ error: 'GET or POST only' }, 405);

  const t0 = performance.now();
  let authed = 0;
  const [uid, body] = await Promise.all([
    caller(req).then((id) => {
      authed = performance.now() - t0;
      return id;
    }),
    req.json().catch(() => null),
  ]);
  if (!uid) return reply({ error: 'signed-out' }, 401);
  const parsed = Req.safeParse(body);
  if (!parsed.success) return reply({ error: 'Bad request' }, 400);
  const r = parsed.data;

  if (r.action === 'delete') {
    // Apple requires in-app account deletion. Saved corner and usage rows go with it (on delete cascade).
    const { error } = await admin.auth.admin.deleteUser(uid);
    if (error) {
      console.error('delete account failed', error.message);
      return reply({ error: 'server' }, 500);
    }
    return reply({ ok: true });
  }

  // A spoken turn starts hearing the rep while the day's count is checked, to save a round trip.
  // ms records how long each step took, so slow turns can be traced in the logs.
  const t1 = performance.now();
  const ms: Record<string, number> = { auth: Math.round(authed), read: Math.round(t1 - t0) };
  const heardEarly =
    r.action === 'turn' && r.audio
      ? stt(fromBase64(r.audio), r.mime ?? 'audio/mp4').then(
          (text) => ({ text, ms: performance.now() - t1 }),
          (error: unknown) => ({ error }),
        )
      : null;
  // While the rep is being heard, open the line to Claude so the answer doesn't wait for it.
  if (heardEarly) {
    fetch('https://api.anthropic.com/')
      .then((res) => res.body?.cancel())
      .catch(() => {});
  }
  const limit = overLimit(uid, r.action === 'buyer')
    .catch((e) => {
      console.error('limit check failed', e);
      return reply({ error: 'server' }, 500);
    })
    .finally(() => {
      ms.limit = Math.round(performance.now() - t1);
    });
  // A live turn gets on with it while the count is checked (see liveTurn).
  if (!(r.action === 'turn' && r.stream)) {
    const over = await limit;
    if (over) return over;
  }

  try {
    switch (r.action) {
      case 'buyer': {
        const notes = r.notes ? `\nThe seller's notes on the real buyer: ${r.notes}` : '';
        const type = r.persona ? `\nThis buyer is a set type: ${PERSONAS[r.persona]} Make the situation, the real concern and the tactic fit that type.` : '';
        const card = await json(
          BuyerCard,
          `Create a realistic buyer for a sales practice round. ${who(r.profile)}
Scenario: ${r.drill.scenario}${notes}${type}
Make the buyer fit what the seller sells and who they sell to, in Australia. Invent plausible numbers in the right currency and scale for this kind of sale.
layer is where the real concern sits: "circumstances", "other people" or "self". deadline is any real time pressure, or "none". company is a company name or "household". tactic is one negotiation habit they use. voice is the speaking voice that suits this buyer: "feminine" or "masculine".`,
          'low',
        );
        return reply(r.persona ? { ...card, persona: r.persona } : card);
      }
      case 'hear':
        return await transcribe(fromBase64(r.audio), r.mime);
      case 'speak':
        return await speak(r.text, r.voice);
      case 'turn': {
        // Spoken round: hear the rep first. Nothing heard means no buyer line.
        let heard: string | undefined;
        let log = r.log;
        if (heardEarly) {
          const h = await heardEarly;
          if ('error' in h) throw h.error;
          heard = h.text;
          ms.hear = Math.round(h.ms);
          if (!heard) return reply({ heard: '', text: '', ended: false, ms });
          log = [...log, { who: 'seller' as const, text: heard }].slice(-80);
        }
        if (r.stream) return liveTurn({ ...r, log }, heard, limit, ms, t0);
        let t = performance.now();
        const turn = await buyerTurn({ ...r, log });
        ms.think = Math.round(performance.now() - t);
        // The buyer's voice rides back with the line. If it fails, the app reads it out itself.
        let audio: string | undefined;
        const clip: DgInfo = {};
        if (r.voice && dgKey()) {
          t = performance.now();
          audio = await tts(turn.text, r.voice, clip)
            .then(toBase64)
            .catch((e) => {
              console.error('voice for turn failed', e instanceof VoiceFail ? e.res.status : e);
              return undefined;
            });
          ms.voice = Math.round(performance.now() - t);
        }
        ms.total = Math.round(performance.now() - t0);
        console.log('turn ms', JSON.stringify({ ...ms, model: BUYER_MODEL, chars: turn.text.length, clip, region: Deno.env.get('SB_REGION') }));
        return reply({ ...turn, heard, audio, ms });
      }
      case 'verdict': {
        const nFix = r.profile.level === 'learning' ? 1 : r.profile.level === 'expert' ? 3 : 2;
        const v = await json(Verdict, verdictPrompt(r, nFix), 'medium');
        const score = Math.max(0, Math.min(100, Math.round(v.score) || 0));
        const ladder = await ladderAdd(uid, score * LADDER_MULT[r.difficulty - 1], true, score);
        return reply({ ...v, ladder });
      }
      case 'redo': {
        const res = await json(
            Redo,
            `You are Metis, a blunt sales coach. ${who(r.profile)} The buyer said: "${r.buyerLine}". Hidden context: ${JSON.stringify(r.buyer)}. The seller's second attempt: "${r.attempt}". Judge it against the Metis playbook (acknowledge first, one good question, reuse their words, no arguing, no invented facts). ${LAW} verdict is Landed, Closer or Missed; why is one sentence; model is the line Metis would say, under 25 words.`,
            'low',
          );
        const ladder = await ladderAdd(uid, LADDER_REDO[res.verdict], false, 0);
        return reply({ ...res, ladder });
      }
    }
  } catch (e) {
    return problem(e);
  }
});
