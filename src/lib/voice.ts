// Voice for the ring: the buyer talks out loud (sentences made by the coach, or the
// phone's own voice when there are none) and the rep holds a button to talk back
// (recorded here, turned into text by the coach).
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

import type { Clip } from '@/lib/coach';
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

type Player = ReturnType<typeof createAudioPlayer>;
/** Clips of the current line that are loaded or playing, and what to do if it is cut off. */
const lineup = new Set<Player>();
let onCut: (() => void) | null = null;
let token = 0;
let n = 0;

/** What the buyer is speaking with right now, shown small in the ring. */
export let voiceMode: string = 'phone';

function drop(p: Player) {
  lineup.delete(p);
  try {
    p.pause();
    p.remove();
  } catch {}
}

function stopPlayer() {
  token++;
  lineup.forEach(drop);
  const cut = onCut;
  onCut = null;
  cut?.();
}

function robot(clean: string, onDone?: () => void) {
  bestVoice().then((voice) =>
    Speech.speak(clean, { voice, language: voice ? undefined : 'en-AU', rate: 1.0, onDone, onStopped: onDone, onError: onDone }),
  );
}

const cleanLine = (text: string) => text.replace(/\[END\]/gi, '').replace(/\*[^*]+\*/g, '').trim();

/** Get one clip loaded and ready to start. Null means the phone reads that sentence itself. */
async function loadClip({ data, type }: Clip): Promise<Player | null> {
  try {
    let uri = `data:audio/${type === 'wav' ? 'wav' : 'mpeg'};base64,${data}`;
    if (Platform.OS !== 'web') {
      const f = new File(Paths.cache, `buyer-line-${n++ % 40}.${type}`);
      if (f.exists) f.delete();
      f.create();
      await f.write(data, { encoding: 'base64' });
      uri = f.uri;
    }
    // Keep the speaker open between sentences, so the next one starts without a gap.
    return createAudioPlayer(uri, { keepAudioSessionActive: true });
  } catch (e) {
    voiceMode = `phone: ${String((e as Error)?.message ?? e).slice(0, 60)}`;
    return null;
  }
}

/**
 * Speak a buyer line that is still arriving. add() takes each sentence as it lands, with
 * the first piece of its voice, and more() the pieces that follow. Each plays straight
 * after the one before; end() says no more are coming.
 * onStart fires when the first sentence starts, onDone once: when the last one
 * finishes or the line is cut off.
 */
export function sayLine(onStart: () => void, onDone: () => void) {
  hush();
  const mine = token;
  const ready = setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
  // text is the sentence on its first piece, and empty on the pieces that follow.
  const items: { text: string; clip: Promise<Player | null> }[] = [];
  let next = 0;
  let busy = false;
  let closed = false;
  let started = false;
  let finished = false;
  let readOut = false; // the phone read this sentence itself, so its other pieces are skipped

  const finish = () => {
    if (finished) return;
    finished = true;
    if (onCut === finish) onCut = null;
    onDone();
  };
  onCut = finish;

  const pump = async () => {
    if (busy || finished) return;
    if (next >= items.length) {
      if (closed) finish();
      return;
    }
    busy = true;
    const { text, clip } = items[next++];
    const [p] = await Promise.all([clip, ready]);
    if (mine !== token) return;
    if (!started) {
      started = true;
      onStart();
    }
    const onward = () => {
      busy = false;
      if (mine === token) pump();
    };
    if (text) readOut = false;
    if (readOut || (!p && !text)) {
      if (p) drop(p);
      return onward();
    }
    if (!p) {
      readOut = true;
      if (voiceMode === 'natural') voiceMode = 'phone: no voice came back';
      return robot(text, onward);
    }
    let over = false;
    let playing = false;
    // A clip that never starts must not hang the call: the phone reads that sentence.
    const guard = setTimeout(() => {
      if (playing || over || mine !== token) return;
      over = true;
      drop(p);
      if (!text) return onward();
      readOut = true;
      voiceMode = 'phone: voice did not start';
      robot(text, onward);
    }, 5000);
    voiceMode = 'natural';
    p.addListener('playbackStatusUpdate', (st) => {
      if (st.playing) playing = true;
      if (st.didJustFinish && !over) {
        over = true;
        clearTimeout(guard);
        drop(p);
        onward();
      }
    });
    p.play();
  };

  const put = (text: string, audio?: Clip) => {
    if (finished || mine !== token) return;
    items.push({
      text,
      // Cut off while the clip was loading: let it go.
      clip: (audio ? loadClip(audio) : Promise.resolve(null)).then((p) => {
        if (p && mine !== token) {
          drop(p);
          return null;
        }
        if (p) lineup.add(p);
        return p;
      }),
    });
    pump();
  };

  return {
    add(text: string, audio?: Clip) {
      const clean = cleanLine(text);
      if (clean) put(clean, audio);
    },
    more: (audio: Clip) => put('', audio),
    end() {
      closed = true;
      pump();
    },
  };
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
    // Back to speaker playback, or iPhone plays the buyer through the earpiece. Not waited
    // for: the recording can go to the coach meanwhile, and playback sets this again.
    setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    if (Date.now() - startedAt.current < 500) return null;
    return recorder.uri;
  }, [recorder]);

  return { on, start, finish };
}
