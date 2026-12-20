// Voice for the ring: the buyer talks out loud (the phone's own voice, free,
// works in Expo Go) and the rep holds a button to talk back (recorded here,
// turned into text by the coach).
import {
  createAudioPlayer,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import * as Speech from 'expo-speech';

import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { voiceOn, voiceSource } from '@/lib/coach';
import type { BuyerCard } from '@/lib/types';
import { useCallback, useRef, useState } from 'react';

// Pick the most natural voice the phone has: Apple's premium and enhanced
// voices sound far less robotic than the default. Novelty voices are skipped.
let picked: Promise<string | undefined> | null = null;
function bestVoice() {
  picked ??= Speech.getAvailableVoicesAsync()
    .then((all) => {
      const rank = (v: Speech.Voice) => {
        const id = v.identifier.toLowerCase();
        if (!v.language.toLowerCase().startsWith('en')) return -1;
        if (/speech\.synthesis|eloquence|compact/.test(id)) return -1;
        let r = 0;
        if (id.includes('premium')) r += 100;
        else if (v.quality === Speech.VoiceQuality.Enhanced || id.includes('enhanced')) r += 50;
        const lang = v.language.toLowerCase();
        r += lang.endsWith('au') ? 10 : lang.endsWith('gb') ? 6 : lang.endsWith('us') ? 4 : 0;
        return r;
      };
      const best = all.map((v) => ({ v, r: rank(v) })).filter((x) => x.r >= 0).sort((a, b) => b.r - a.r)[0];
      return best?.v.identifier;
    })
    .catch(() => undefined);
  return picked;
}

// Natural voices (Deepgram Aura-2), Australian first. Each buyer keeps one voice.
const POOL = {
  feminine: ['aura-2-theia-en', 'aura-2-pandora-en', 'aura-2-thalia-en', 'aura-2-helena-en'],
  masculine: ['aura-2-hyperion-en', 'aura-2-draco-en', 'aura-2-orion-en', 'aura-2-arcas-en'],
};
export function voiceFor(buyer: BuyerCard) {
  const pool = POOL[buyer.voice ?? 'feminine'];
  let h = 0;
  for (const c of buyer.name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  // Half the buyers get the Australian voice, the rest spread over the others.
  return h % 2 === 0 ? pool[0] : pool[1 + (h % 3)];
}

let player: ReturnType<typeof createAudioPlayer> | null = null;
let token = 0;
let n = 0;

/** What the buyer is speaking with right now, shown small in the ring. */
export let voiceMode: string = 'phone';

function stopPlayer() {
  token++;
  if (player) {
    try {
      player.pause();
      player.remove();
    } catch {}
    player = null;
  }
}

function robot(clean: string, onDone?: () => void) {
  bestVoice().then((voice) =>
    Speech.speak(clean, { voice, language: voice ? undefined : 'en-AU', rate: 1.0, onDone, onStopped: onDone, onError: onDone }),
  );
}

const cleanLine = (text: string) => text.replace(/\[END\]/gi, '').replace(/\*[^*]+\*/g, '').trim();

/** Play an MP3 file or address; falls back to the phone's voice if it never starts. */
function play(src: string, clean: string, mine: number, onDone?: () => void) {
  if (mine !== token) return onDone?.(); // cut off while loading
  voiceMode = 'natural';
  const p = createAudioPlayer(src);
  player = p;
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    clearTimeout(guard);
    onDone?.();
  };
  let started = false;
  const guard = setTimeout(() => {
    if (started || mine !== token) return;
    if (player === p) stopPlayer();
    voiceMode = 'phone: voice did not start';
    finished = true;
    robot(clean, onDone);
  }, 8000);
  p.addListener('playbackStatusUpdate', (st) => {
    if (st.playing) started = true;
    if (st.didJustFinish) {
      finish();
      if (player === p) stopPlayer();
    }
  });
  p.play();
}

/** Read a buyer line aloud. Calls onDone when finished or stopped. */
export function say(text: string, onDone?: () => void, buyer?: BuyerCard) {
  hush();
  const clean = cleanLine(text);
  if (!clean) return onDone?.();
  const mine = token;
  // Play through the loudspeaker even when the silent switch is on.
  setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true })
    .catch(() => {})
    .then(async () => {
      if (!buyer || !(await voiceOn())) {
        voiceMode = 'phone: voice not on at the coach';
        return robot(clean, onDone);
      }
      if (mine !== token) return onDone?.(); // cut off while checking
      const src = await voiceSource(clean, voiceFor(buyer));
      // On the phone, download the MP3 natively first, then play the file.
      const local =
        Platform.OS === 'web'
          ? src.uri
          : (await File.downloadFileAsync(src.uri, new File(Paths.cache, `buyer-${n++ % 4}.mp3`), { headers: src.headers, idempotent: true }))
              .uri;
      play(local, clean, mine, onDone);
    })
    .catch((e) => {
      voiceMode = `phone: ${String((e as Error)?.message ?? e).slice(0, 60)}`;
      robot(clean, onDone);
    });
}

/** Play a buyer line whose voice already came back with the reply (MP3 as base64). */
export function sayAudio(mp3: string, text: string, onDone?: () => void) {
  hush();
  const clean = cleanLine(text);
  const mine = token;
  setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true })
    .catch(() => {})
    .then(async () => {
      if (mine !== token) return onDone?.();
      if (Platform.OS === 'web') return play(`data:audio/mpeg;base64,${mp3}`, clean, mine, onDone);
      const f = new File(Paths.cache, `buyer-${n++ % 4}.mp3`);
      if (f.exists) f.delete();
      f.create();
      await f.write(mp3, { encoding: 'base64' });
      play(f.uri, clean, mine, onDone);
    })
    .catch((e) => {
      voiceMode = `phone: ${String((e as Error)?.message ?? e).slice(0, 60)}`;
      robot(clean, onDone);
    });
}

export const hush = () => {
  stopPlayer();
  Speech.stop();
};

/** Hold-to-talk microphone. start() on press in, finish() on release gives the file. */
export function useMic() {
  // Mono, 64 kbps: plenty for speech, and a smaller upload.
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64000 });
  const [on, setOn] = useState(false);
  const starting = useRef<Promise<'ok' | 'denied' | 'failed'> | null>(null);
  const startedAt = useRef(0);

  const start = useCallback(() => {
    starting.current = (async () => {
      try {
        const perm = await requestRecordingPermissionsAsync();
        if (!perm.granted) return 'denied' as const;
        hush();
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        await recorder.prepareToRecordAsync();
        recorder.record();
        startedAt.current = Date.now();
        setOn(true);
        return 'ok' as const;
      } catch {
        return 'failed' as const;
      }
    })();
    return starting.current;
  }, [recorder]);

  /** Stops recording. Returns the file, or null if nothing usable was recorded. */
  const finish = useCallback(async () => {
    const started = starting.current ? await starting.current : 'failed';
    starting.current = null;
    if (started !== 'ok') return null;
    setOn(false);
    try {
      await recorder.stop();
    } catch {
      return null;
    }
    // Back to speaker playback, or iPhone plays the buyer through the earpiece.
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    if (Date.now() - startedAt.current < 500) return null;
    return recorder.uri;
  }, [recorder]);

  return { on, start, finish };
}
