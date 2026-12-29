// The app's line to the coach. Every call goes to the "coach" Supabase Edge
// Function, which talks to Claude. Set EXPO_PUBLIC_DEMO=1 to use the scripted
// demo buyer instead (no network, no cost).
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { DRILLS, type Drill } from '@/content/drills';
import { stageByKey } from '@/content/playbook';
import { aiAllowed } from '@/lib/consent';
import * as demo from '@/lib/demo';
import { demoPoints } from '@/lib/ladder';
import type { Profile } from '@/lib/store';
import type { BuyerCard, Line, RedoResult, Verdict } from '@/lib/types';

import { accessToken, live, SUPABASE_KEY as KEY, SUPABASE_URL as URL_ } from '@/lib/supabase';

export { live };

// Supabase gave the deployed coach the slug "super-action"; the code is supabase/functions/coach.
const FUNCTION = process.env.EXPO_PUBLIC_COACH_FUNCTION ?? 'super-action';

// Hearing the rep needs Deepgram behind the coach. Off until it is set up; the
// rep types (or uses the keyboard's own mic) meanwhile.
export const canHear = live && process.env.EXPO_PUBLIC_VOICE !== '0';

export class CoachError extends Error {
  constructor(
    public kind: 'refused' | 'busy' | 'offline' | 'server' | 'voiceoff' | 'limit' | 'signedout' | 'consent',
    public detail = '',
  ) {
    super(kind);
  }
}

/** Nothing about the rep goes to the AI services until they have agreed (app/consent). */
function needAi() {
  if (live && !aiAllowed()) throw new CoachError('consent');
}

/** Headers for every coach call: the publishable key, plus who is signed in. */
async function headers(): Promise<Record<string, string>> {
  const token = await accessToken();
  if (!token) throw new CoachError('signedout');
  return { apikey: KEY, Authorization: `Bearer ${token}` };
}

/** 401 means the sign-in ran out; 429 is either the daily limit or Claude being busy. */
async function fail(res: Response): Promise<never> {
  const body = (await res.json().catch(() => ({}))) as { error?: string; deepgram?: number };
  if (res.status === 401) throw new CoachError('signedout');
  if (res.status === 429) throw new CoachError(body.error === 'limit' ? 'limit' : 'busy');
  if (res.status === 422) throw new CoachError('refused');
  if (res.status === 503) throw new CoachError('voiceoff');
  throw new CoachError('server', body.deepgram ? `voice ${res.status} / deepgram ${body.deepgram}` : '');
}

async function call<T>(body: object, timeoutMs = 60000): Promise<T> {
  const h = await headers();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${URL_}/functions/v1/${FUNCTION}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...h },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch {
    throw new CoachError('offline');
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) await fail(res);
  return (await res.json()) as T;
}

const wireProfile = (p: Profile) => ({ sell: p.sell, who: p.who, call: p.call, level: p.level });
const wireDrill = (d: Drill) => ({
  id: d.id,
  name: d.name,
  scenario: d.scenario,
  ending: d.ending,
  stages: d.stages.map((k) => {
    const s = stageByKey(k);
    return { key: s.key, name: s.name, goal: s.goal, watch: s.watch };
  }),
});

export async function makeBuyer(profile: Profile, drill: Drill, notes?: string, persona?: string): Promise<BuyerCard> {
  needAi();
  if (!live) return { ...(await demo.makeBuyer(profile, drill)), persona };
  const card = await call<BuyerCard>({ action: 'buyer', profile: wireProfile(profile), drill: wireDrill(drill), notes: notes || undefined, persona });
  // Keep the pick on the card even if an older coach did not echo it back.
  return persona ? { ...card, persona } : card;
}

/** A piece of the buyer's voice, as base64. */
export type Clip = { data: string; type: 'mp3' | 'wav' };
export type TurnResult = { text: string; ended: boolean; heard?: string; audio?: string };

/** Read a recording as base64 (the phone's file plumbing is unreliable for raw uploads). */
async function audioBase64(uri: string) {
  if (Platform.OS !== 'web') return new File(uri).base64();
  const buf = new Uint8Array(await (await fetch(uri)).arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
  return btoa(bin);
}

function mimeOf(uri: string) {
  const ext = uri.split('?')[0].split('.').pop()?.toLowerCase();
  return ext === 'webm' ? 'audio/webm' : ext === 'wav' ? 'audio/wav' : 'audio/mp4';
}

/** Reads the coach's event stream: one JSON event per "data:" line. */
async function readEvents(res: Response, on: (e: Record<string, unknown>) => void) {
  const reader = res.body!.getReader();
  // Split on line breaks as bytes, so a character cut in half between two reads survives.
  let held: Uint8Array[] = [];
  const decoder = new TextDecoder();
  const line = (bytes: Uint8Array) => {
    const parts = [...held, bytes];
    held = [];
    const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) {
      all.set(p, at);
      at += p.length;
    }
    const text = decoder.decode(all);
    if (text.startsWith('data: ')) on(JSON.parse(text.slice(6)));
  };
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    let from = 0;
    for (let i = value.indexOf(10); i >= 0; i = value.indexOf(10, from)) {
      line(value.subarray(from, i));
      from = i + 1;
    }
    if (from < value.length) held.push(value.slice(from));
  }
}

const statusError = (status: number, error?: string) => {
  if (status === 429) return new CoachError(error === 'limit' ? 'limit' : 'busy');
  if (status === 422) return new CoachError('refused');
  if (status === 503) return new CoachError('voiceoff');
  return new CoachError('server');
};

/**
 * The buyer's next line. For spoken rounds pass the rep's recording (heard comes
 * back as text) and the buyer's voice. The line arrives a sentence at a time, and the
 * voice in short pieces: onSay gets each sentence with the first piece of its voice,
 * onMore the pieces that follow.
 */
export async function buyerTurn(
  profile: Profile,
  drill: Drill,
  difficulty: 1 | 2 | 3,
  buyer: BuyerCard,
  log: Line[],
  opts: {
    recording?: string;
    voice?: string;
    onHeard?: (text: string) => void;
    onSay?: (text: string, audio?: Clip) => void;
    onMore?: (audio: Clip) => void;
  } = {},
): Promise<TurnResult> {
  needAi();
  if (!live) {
    const r = await demo.buyerTurn(buyer, log);
    opts.onSay?.(r.text);
    return r;
  }
  const extra: Record<string, string> = {};
  if (opts.recording) {
    extra.audio = await audioBase64(opts.recording);
    extra.mime = mimeOf(opts.recording);
  }
  if (opts.voice) extra.voice = opts.voice;
  const body = { action: 'turn', profile: wireProfile(profile), drill: wireDrill(drill), difficulty, buyer, log, stream: true, wav: true, ...extra };
  const h = await headers();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 40000);
  const said: string[] = [];
  let heard: string | undefined;
  let end: { text: string; ended: boolean } | undefined;
  let broke: CoachError | undefined;
  try {
    const res = await fetch(`${URL_}/functions/v1/${FUNCTION}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...h },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) await fail(res);
    if (!res.headers.get('content-type')?.includes('event-stream')) {
      // Nothing was heard, or an older coach that answers in one piece.
      const r = (await res.json()) as TurnResult;
      if (r.heard) opts.onHeard?.(r.heard);
      if (r.text) opts.onSay?.(r.text, r.audio ? { data: r.audio, type: 'mp3' } : undefined);
      return r;
    }
    // A coach that doesn't know about pieces sends each sentence whole, as MP3 (base64 "//" or "SUQz").
    const clip = (data: unknown): Clip | undefined =>
      typeof data === 'string' && data ? { data, type: data.startsWith('UklGR') ? 'wav' : 'mp3' } : undefined;
    await readEvents(res, (e) => {
      if (e.t === 'heard') opts.onHeard?.((heard = e.text as string));
      else if (e.t === 'say') {
        said.push(e.text as string);
        opts.onSay?.(e.text as string, clip(e.audio));
      } else if (e.t === 'more') opts.onMore?.(clip(e.audio)!);
      else if (e.t === 'end') end = e as unknown as typeof end;
      else if (e.t === 'error') broke = statusError(e.status as number, e.error as string);
    });
  } catch (e) {
    broke = e instanceof CoachError ? e : new CoachError('offline');
  } finally {
    clearTimeout(timer);
  }
  if (end) return { text: end.text, ended: end.ended, heard };
  // The line dropped part way: what the buyer already said stands.
  if (said.length) return { text: said.join(' '), ended: false, heard };
  throw broke ?? new CoachError('server');
}

/** Wake the coach while the rep is still talking, so the reply doesn't wait for it to start up. */
export function warmCoach() {
  if (!live) return;
  fetch(`${URL_}/functions/v1/${FUNCTION}?voicecheck=1&apikey=${KEY}`, { headers: { apikey: KEY } }).catch(() => {});
}

export async function scoreRound(
  profile: Profile,
  drill: Drill,
  difficulty: 1 | 2 | 3,
  buyer: BuyerCard,
  log: Line[],
): Promise<Verdict> {
  needAi();
  if (!live) {
    const v = await demo.scoreRound(drill, buyer, log);
    return { ...v, ladder: demoPoints(Math.round(v.score * [1, 1.25, 1.5][difficulty - 1])) };
  }
  return call({
    action: 'verdict',
    profile: wireProfile(profile),
    drill: wireDrill(drill),
    difficulty,
    buyer,
    log,
    drillIds: DRILLS.map((d) => d.id),
  });
}

export async function judgeRedo(profile: Profile, buyer: BuyerCard, buyerLine: string, attempt: string): Promise<RedoResult> {
  needAi();
  if (!live) {
    const r = await demo.judgeRedo(attempt);
    return { ...r, ladder: demoPoints({ Landed: 15, Closer: 8, Missed: 3 }[r.verdict]) };
  }
  return call({ action: 'redo', profile: wireProfile(profile), buyer, buyerLine, attempt });
}

/** Turn the rep's recording into text (Deepgram, via the coach). */
export async function hear(uri: string): Promise<string> {
  needAi();
  if (!live) throw new CoachError('voiceoff');
  const mime = mimeOf(uri);
  const audio = await audioBase64(uri);
  const h = await headers();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);
  let res: Response;
  try {
    res = await fetch(`${URL_}/functions/v1/${FUNCTION}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...h },
      body: JSON.stringify({ action: 'hear', audio, mime }),
      signal: ctrl.signal,
    });
  } catch {
    throw new CoachError('offline');
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) await fail(res);
  return ((await res.json()) as { text: string }).text;
}

/** Is the natural voice switched on at the coach? Asked once per app session. */
let voiceOk: Promise<boolean> | null = null;
export function voiceOn(): Promise<boolean> {
  if (!live) return Promise.resolve(false);
  voiceOk ??= fetch(`${URL_}/functions/v1/${FUNCTION}?voicecheck=1&apikey=${KEY}`, { headers: { apikey: KEY } })
    .then((r) => r.status === 204)
    .catch(() => {
      voiceOk = null; // try again next line
      return false;
    });
  return voiceOk;
}

/** Delete the rep's account and everything saved to it (Apple requires this in the app). */
export async function deleteAccount(): Promise<void> {
  await call({ action: 'delete' });
}

export const errorText = (e: unknown) =>
  e instanceof CoachError
    ? (e.detail ? `[${e.detail}] ` : '') +
      {
        refused: 'The coach would not run that one. Try a different line.',
        busy: 'The coach is flat out. Give it ten seconds and go again.',
        offline: 'No signal. Check your connection and go again.',
        server: 'Line dropped. Go again.',
        voiceoff: 'Talking is not switched on yet. Tap "Type instead" for now.',
        limit: "That's today's rounds done. The bell rings again tomorrow.",
        signedout: 'Your sign-in ran out. Close Metis, open it and sign in again.',
        consent: 'Rounds need your OK for the AI services first. Open your corner and tap "AI and your data".',
      }[e.kind]
    : 'Line dropped. Go again.';
