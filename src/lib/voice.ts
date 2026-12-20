// Voice for the ring: the buyer talks out loud (the phone's own voice, free,
// works in Expo Go) and the rep holds a button to talk back (recorded here,
// turned into text by the coach).
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import * as Speech from 'expo-speech';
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

/** Read a buyer line aloud. Calls onDone when finished or stopped. */
export function say(text: string, onDone?: () => void) {
  Speech.stop();
  const clean = text.replace(/\[END\]/gi, '').replace(/\*[^*]+\*/g, '').trim();
  if (!clean) return onDone?.();
  // Play through the loudspeaker even when the silent switch is on.
  Promise.all([setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {}), bestVoice()]).then(
    ([, voice]) => Speech.speak(clean, { voice, language: voice ? undefined : 'en-AU', rate: 1.0, onDone, onStopped: onDone, onError: onDone }),
  );
}

export const hush = () => {
  Speech.stop();
};

/** Hold-to-talk microphone. start() on press in, finish() on release gives the file. */
export function useMic() {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [on, setOn] = useState(false);
  const starting = useRef<Promise<'ok' | 'denied' | 'failed'> | null>(null);
  const startedAt = useRef(0);

  const start = useCallback(() => {
    starting.current = (async () => {
      try {
        const perm = await requestRecordingPermissionsAsync();
        if (!perm.granted) return 'denied' as const;
        Speech.stop();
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
