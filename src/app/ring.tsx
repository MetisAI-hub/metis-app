// In the ring: a live conversation with the hidden buyer, like a phone call.
// The buyer talks out loud; the rep holds the button to talk back (or types).
// No countdown: the clock counts up and the buyer ends the round when a real
// call would end.
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Svg, { Path, Rect } from 'react-native-svg';

import { Body, Button, Head, Label } from '@/components/ui';
import { Wave } from '@/components/wave';
import { DIFFICULTIES } from '@/content/drills';
import { stageByKey } from '@/content/playbook';
import { buyerTurn, canHear, CoachError, errorText, voiceOn as coachVoiceOn, warmCoach } from '@/lib/coach';
import { useRound } from '@/lib/round';
import { useStore } from '@/lib/store';
import type { Line } from '@/lib/types';
import { hush, sayLine, useMic, voiceFor, voiceMode } from '@/lib/voice';
import { color, font, radius, space } from '@/theme';

export default function Ring() {
  const { round, setRound } = useRound();
  const { state } = useStore();
  const [say, setSay] = useState('');
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [err, setErr] = useState('');
  const [secs, setSecs] = useState(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const opened = useRef(false);
  const mic = useMic();
  const [typing, setTyping] = useState(!canHear);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [voiceOn, setVoiceOn] = useState(true);
  const voiceRef = useRef(true);
  voiceRef.current = voiceOn;
  const [talking, setTalking] = useState(false);
  const [hearing, setHearing] = useState(false);
  const [showLog, setShowLog] = useState(false);

  const log = round?.log ?? [];

  // False once the rep has left the ring, so a line that ends late can't move them on again.
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  // One call to the coach per turn: it hears the rep (when they talked), then sends the
  // buyer's line back a sentence at a time. Each sentence is spoken as soon as it lands.
  const buyerSpeaks = useCallback(
    async (current: Line[], recording?: string) => {
      if (!round) return;
      setBusy(true);
      setErr('');
      let ended = false;
      let quiet = false; // the buyer's voice has finished, or was cut off
      const toVerdict = (after: number) =>
        setTimeout(() => {
          if (here.current) router.replace('/verdict');
        }, after);
      const speech = voiceRef.current
        ? sayLine(
            () => setTalking(true),
            () => {
              quiet = true;
              setTalking(false);
              if (ended) toVerdict(900);
            },
          )
        : null;
      const show = (buyer?: string) => {
        const lines = buyer ? [...current, { who: 'buyer' as const, text: buyer }] : current;
        setRound((rd) => (rd ? { ...rd, log: lines } : rd));
      };
      let said = '';
      try {
        const voice = voiceRef.current && (await coachVoiceOn()) ? voiceFor(round.buyer) : undefined;
        const r = await buyerTurn(state.profile!, round.drill, round.difficulty, round.buyer, current, {
          recording,
          voice,
          onHeard: (text) => {
            current = [...current, { who: 'seller' as const, text }];
            show();
          },
          onSay: (text, audio) => {
            said = said ? `${said} ${text}` : text;
            show(said);
            speech?.add(text, audio);
          },
          onMore: (audio) => speech?.more(audio),
        });
        if (recording && !r.heard) {
          setErr("Didn't catch that. Hold the button the whole time you talk.");
          return;
        }
        show(r.text);
        if (r.ended) {
          ended = true;
          setOver(true);
          if (!speech) toVerdict(2200);
          else if (quiet) toVerdict(900);
        }
      } catch (e) {
        setErr(errorText(e));
        if (e instanceof CoachError && e.kind === 'voiceoff') setTyping(true);
      } finally {
        speech?.end();
        setBusy(false);
      }
    },
    [round, setRound, state.profile],
  );

  // The buyer picks up first.
  useEffect(() => {
    if (round && !opened.current && round.log.length === 0) {
      opened.current = true;
      buyerSpeaks([]);
    }
  }, [round, buyerSpeaks]);

  // Stop the buyer's voice when leaving the ring.
  useEffect(() => hush, []);

  useEffect(() => {
    if (over) return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [over]);

  if (!round) {
    return (
      <SafeAreaView style={s.page}>
        <View style={{ padding: space.lg }}>
          <Head size="md">No round running.</Head>
          <Button title="Back to Agon" onPress={() => router.replace('/agon')} />
        </View>
      </SafeAreaView>
    );
  }

  const sendLine = (t: string) => {
    if (!t || busy || over) return;
    const next = [...log, { who: 'seller' as const, text: t }];
    setRound({ ...round, log: next });
    buyerSpeaks(next);
  };

  const send = () => {
    const t = say.trim();
    if (!t) return;
    setSay('');
    sendLine(t);
  };

  const talkStart = async () => {
    if (busy || over || hearing) return;
    setErr('');
    hush();
    setTalking(false);
    warmCoach();
    const r = await mic.start();
    if (r === 'denied') setErr('Metis needs your microphone. Turn it on in your phone Settings, or tap "Type instead".');
    if (r === 'failed') setErr('The microphone would not start. Try again, or tap "Type instead".');
  };

  const talkEnd = async () => {
    const uri = await mic.finish();
    if (!uri) return;
    if (busy || over) return;
    setHearing(true);
    try {
      await buyerSpeaks(log, uri);
    } finally {
      setHearing(false);
    }
  };

  const toggleVoice = () => {
    if (voiceOn) {
      hush();
      setTalking(false);
    }
    setVoiceOn(!voiceOn);
  };

  const firstName = round.buyer.name.split(' ')[0];
  const micLabel = mic.on
    ? 'Listening. Let go to send.'
    : talking
      ? `${firstName} is talking.${busy ? '' : ' Hold to cut in.'}`
      : busy || hearing
        ? `${firstName} is thinking…`
        : 'Hold to talk';
  const micOff = busy || over || hearing;

  const end = () => {
    hush();
    if (!log.some((l) => l.who === 'seller')) {
      setRound(null);
      router.back();
      return;
    }
    setOver(true);
    router.replace('/verdict');
  };

  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;

  const lastBuyer = [...log].reverse().find((l) => l.who === 'buyer');
  const lastYou = [...log].reverse().find((l) => l.who === 'seller');
  const quote = lastBuyer?.text.replace(/\[END\]/gi, '').trim() ?? '';
  const qSize = quote.length < 70 ? 40 : quote.length < 140 ? 30 : quote.length < 240 ? 23 : 19;
  const turns = log.filter((l) => l.who === 'seller').length;
  const hints = round.drill.stages.flatMap((k) => stageByKey(k).moves);
  const hint = hints[turns % hints.length];
  const waveLabel = mic.on ? 'YOUR ANSWER' : talking ? `${firstName.toUpperCase()} IS TALKING` : busy || hearing ? `${firstName.toUpperCase()} IS THINKING` : 'THE LINE IS YOURS';

  return (
    <SafeAreaView style={s.page} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.col}>
          <View style={s.top}>
            <Label style={{ color: color.bone, fontFamily: font.monoBold }}>METIS</Label>
            <View style={s.status}>
              <View style={[s.live, over && { backgroundColor: color.tick }]} />
              <Label style={{ color: color.bone }}>
                {DIFFICULTIES[round.difficulty - 1].name.toUpperCase()} / {clock}
              </Label>
            </View>
          </View>

          <ScrollView
            ref={scroll}
            style={{ flex: 1 }}
            contentContainerStyle={s.body}
            keyboardShouldPersistTaps="handled">
            <Label>
              {round.buyer.name.toUpperCase()}, {round.buyer.role.toUpperCase()} {lastBuyer ? 'SAYS' : 'IS PICKING UP'}
            </Label>
            {lastBuyer ? (
              <Text style={[s.quote, { fontSize: qSize }]}>“{quote}”</Text>
            ) : (
              <Text style={[s.quote, { fontSize: 40, color: color.dim }]}>Ringing…</Text>
            )}
            {lastYou && !mic.on ? (
              <Body dim style={{ marginTop: space.xs }}>
                You: {lastYou.text}
              </Body>
            ) : null}

            <View style={{ marginTop: space.lg, gap: 6 }}>
              <View style={s.between}>
                <Label hot={mic.on} style={mic.on ? { fontFamily: font.monoBold } : undefined}>
                  {waveLabel}
                </Label>
                <Label>{String(turns).padStart(2, '0')} LINES</Label>
              </View>
              <Wave active={mic.on || talking} tint={mic.on ? color.blaze : color.bone} />
            </View>

            {over ? (
              <Label hot style={{ marginTop: space.md }}>
                {firstName.toUpperCase()} HAS ENDED THE CALL. SCORING…
              </Label>
            ) : null}
            {err ? (
              <View style={{ marginTop: space.md }}>
                <Body style={{ color: color.blaze }}>{err}</Body>
                {!busy && !hearing && log.at(-1)?.who === 'seller' ? (
                  <Button kind="ghost" title="Try again" onPress={() => buyerSpeaks(log)} />
                ) : null}
              </View>
            ) : null}

            <View style={s.corner}>
              <View style={s.between}>
                <Label>FROM YOUR CORNER</Label>
                <Label style={{ color: color.bone }}>FIND THE HIDDEN CARD</Label>
              </View>
              <Body>{hint}</Body>
              <Label style={{ marginTop: 2, lineHeight: 16 }}>
                Their target, walk-away, alternative and deadline are hidden. Ask until you have them.
              </Label>
            </View>

            <Pressable onPress={() => setShowLog(!showLog)} hitSlop={10} accessibilityRole="button" style={{ marginTop: space.lg }}>
              <Label>{showLog ? 'HIDE THE CALL' : 'SHOW THE WHOLE CALL'}</Label>
            </Pressable>
            {showLog
              ? log.map((m, i) => (
                  <View key={i} style={[s.msg, m.who === 'buyer' ? s.buyer : s.seller]}>
                    <Label style={{ fontSize: 11 }}>{m.who === 'buyer' ? firstName : 'You'}</Label>
                    <Body>{m.text.replace(/\[END\]/gi, '').trim()}</Body>
                  </View>
                ))
              : null}
          </ScrollView>

          {typing ? (
            <View style={s.composer}>
              <TextInput
                ref={input}
                value={say}
                onChangeText={setSay}
                placeholder={canHear ? 'Your move…' : 'Type, or tap the mic on your keyboard'}
                placeholderTextColor={color.dim}
                multiline
                editable={!over}
                accessibilityLabel="Your line"
                style={s.input}
                onSubmitEditing={send}
                blurOnSubmit={false}
              />
              <Button kind="key" title="SEND" disabled={busy || over || !say.trim()} onPress={send} style={s.send} />
            </View>
          ) : (
            <Text style={s.micHint}>{micLabel}</Text>
          )}
          <View style={s.controls}>
            <Pressable
              onPress={() => (canHear ? setTyping(!typing) : setShowLog(!showLog))}
              accessibilityRole="button"
              style={({ pressed }) => [s.side, pressed && { opacity: 0.7 }]}>
              <Text style={s.sideText}>{canHear ? (typing ? 'TALK' : 'TYPE') : showLog ? 'HIDE CALL' : 'SHOW CALL'}</Text>
            </Pressable>
            <Pressable
              onPressIn={typing ? undefined : talkStart}
              onPressOut={typing ? undefined : talkEnd}
              onPress={typing ? () => (canHear ? setTyping(false) : input.current?.focus()) : undefined}
              disabled={micOff}
              accessibilityRole="button"
              accessibilityLabel="Hold to talk"
              style={[s.mic, mic.on && s.micOn, micOff && { opacity: 0.45 }]}>
              <MicIcon on={mic.on} />
            </Pressable>
            <Pressable onPress={end} disabled={over} accessibilityRole="button" style={({ pressed }) => [s.side, pressed && { opacity: 0.7 }, over && { opacity: 0.4 }]}>
              <Text style={s.sideText}>END ROUND</Text>
            </Pressable>
          </View>
          <Pressable onPress={toggleVoice} hitSlop={10} accessibilityRole="button" style={{ alignSelf: 'center', marginTop: space.sm }}>
            <Label hot={voiceOn}>{voiceOn ? `BUYER VOICE ON / ${voiceMode.toUpperCase()}` : 'BUYER VOICE OFF'}</Label>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function MicIcon({ on }: { on: boolean }) {
  const c = on ? color.bone : color.bg;
  return (
    <Svg width={30} height={30} viewBox="0 0 24 24" fill="none">
      <Rect x={9} y={3} width={6} height={11} rx={3} fill={c} />
      <Path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" stroke={c} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  col: { flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.sm },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 32 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  live: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.blaze },
  body: { paddingTop: space.lg, paddingBottom: space.lg },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  quote: { fontFamily: font.head, color: color.bone, textTransform: 'uppercase', marginTop: space.sm, includeFontPadding: false },
  corner: {
    marginTop: space.lg,
    backgroundColor: color.panel,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.md,
    padding: space.lg,
    gap: 8,
  },
  msg: { maxWidth: '88%', padding: space.md, borderRadius: radius.md, borderWidth: 1, gap: 2, marginTop: space.sm },
  buyer: { alignSelf: 'flex-start', backgroundColor: color.panel, borderColor: color.line },
  seller: { alignSelf: 'flex-end', backgroundColor: color.blazeDeep, borderColor: color.blazeEdge },
  composer: { flexDirection: 'row', gap: 6, alignItems: 'stretch', marginBottom: space.sm },
  input: {
    flex: 1,
    minHeight: 52,
    maxHeight: 120,
    fontFamily: font.body,
    fontSize: 16,
    color: color.bone,
    backgroundColor: color.panel,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.sm,
    padding: space.md,
  },
  send: { justifyContent: 'center', minWidth: 76, marginTop: 0 },
  micHint: {
    fontFamily: font.monoBold,
    fontSize: 12,
    letterSpacing: 1.5,
    color: color.bone,
    textTransform: 'uppercase',
    textAlign: 'center',
    marginBottom: space.md,
  },
  controls: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  side: {
    flex: 1,
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.panel,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 3,
    borderBottomColor: '#050505',
  },
  sideText: { fontFamily: font.monoBold, fontSize: 11, letterSpacing: 1, color: color.bone },
  mic: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: color.blaze,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 8,
    borderColor: 'rgba(255,106,0,0.18)',
  },
  micOn: { backgroundColor: '#D94F00', transform: [{ scale: 1.08 }] },
});
