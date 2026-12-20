// The app's line to the coach. Every call goes to the "coach" Supabase Edge
// Function, which talks to Claude. Set EXPO_PUBLIC_DEMO=1 to use the scripted
// demo buyer instead (no network, no cost).
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { DRILLS, type Drill } from '@/content/drills';
import { stageByKey } from '@/content/playbook';
import * as demo from '@/lib/demo';
import type { Profile } from '@/lib/store';
import type { BuyerCard, Line, RedoResult, Verdict } from '@/lib/types';

// Public values: the project URL and the publishable key are meant to ship
// inside the app. The secret key and the Claude key never leave Supabase.
const URL_ = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://fvupwucjbtljsvpsrufu.supabase.co';
const KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? 'sb_publishable_bIL0YAMdWraAc0uiyHMofA_pTo5e_ds';

// Supabase gave the deployed coach the slug "super-action"; the code is supabase/functions/coach.
const FUNCTION = process.env.EXPO_PUBLIC_COACH_FUNCTION ?? 'super-action';

export const live = process.env.EXPO_PUBLIC_DEMO !== '1' && Boolean(URL_ && KEY);

// Hearing the rep needs Deepgram behind the coach. Off until it is set up; the
// rep types (or uses the keyboard's own mic) meanwhile.
export const canHear = live && process.env.EXPO_PUBLIC_VOICE !== '0';

export class CoachError extends Error {
  constructor(
    public kind: 'refused' | 'busy' | 'offline' | 'server' | 'voiceoff',
    public detail = '',
  ) {
    super(kind);
  }
}

async function call<T>(body: object): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${URL_}/functions/v1/${FUNCTION}`, {
      method: 'POST',
      // Publishable keys are not JWTs, so they go in the apikey header only.
      headers: { 'Content-Type': 'application/json', apikey: KEY },
      body: JSON.stringify(body),
    });
  } catch {
    throw new CoachError('offline');
  }
  if (res.status === 422) throw new CoachError('refused');
  if (res.status === 429) throw new CoachError('busy');
  if (!res.ok) throw new CoachError('server');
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

export function makeBuyer(profile: Profile, drill: Drill, notes?: string): Promise<BuyerCard> {
  if (!live) return demo.makeBuyer(profile, drill);
  return call({ action: 'buyer', profile: wireProfile(profile), drill: wireDrill(drill), notes: notes || undefined });
}

export function buyerTurn(
  profile: Profile,
  drill: Drill,
  difficulty: 1 | 2 | 3,
  buyer: BuyerCard,
  log: Line[],
): Promise<{ text: string; ended: boolean }> {
  if (!live) return demo.buyerTurn(buyer, log);
  return call({ action: 'turn', profile: wireProfile(profile), drill: wireDrill(drill), difficulty, buyer, log });
}

export function scoreRound(
  profile: Profile,
  drill: Drill,
  difficulty: 1 | 2 | 3,
  buyer: BuyerCard,
  log: Line[],
): Promise<Verdict> {
  if (!live) return demo.scoreRound(drill, buyer, log);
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

export function judgeRedo(profile: Profile, buyer: BuyerCard, buyerLine: string, attempt: string): Promise<RedoResult> {
  if (!live) return demo.judgeRedo(attempt);
  return call({ action: 'redo', profile: wireProfile(profile), buyer, buyerLine, attempt });
}

/** Turn the rep's recording into text (Deepgram, via the coach). */
export async function hear(uri: string): Promise<string> {
  if (!live) throw new CoachError('voiceoff');
  const ext = uri.split('?')[0].split('.').pop()?.toLowerCase();
  const mime = ext === 'webm' ? 'audio/webm' : ext === 'wav' ? 'audio/wav' : 'audio/mp4';
  // Sent as base64 inside JSON: the phone's file and blob plumbing is not
  // reliable for raw uploads, plain JSON always is.
  let audio: string;
  if (Platform.OS === 'web') {
    const buf = new Uint8Array(await (await fetch(uri)).arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
    audio = btoa(bin);
  } else {
    audio = await new File(uri).base64();
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);
  let res: Response;
  try {
    res = await fetch(`${URL_}/functions/v1/${FUNCTION}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: KEY },
      body: JSON.stringify({ action: 'hear', audio, mime }),
      signal: ctrl.signal,
    });
  } catch {
    throw new CoachError('offline');
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 503) throw new CoachError('voiceoff');
  if (res.status === 429) throw new CoachError('busy');
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { deepgram?: number };
    throw new CoachError('server', `voice ${res.status}${body.deepgram ? ` / deepgram ${body.deepgram}` : ''}`);
  }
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

/** Address the audio player streams a buyer line from (Deepgram Aura-2, via the coach). */
export function voiceSource(text: string, voice: string) {
  const q = `speak=${encodeURIComponent(text)}&voice=${voice}&apikey=${KEY}`;
  return { uri: `${URL_}/functions/v1/${FUNCTION}?${q}`, headers: { apikey: KEY } };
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
      }[e.kind]
    : 'Line dropped. Go again.';
