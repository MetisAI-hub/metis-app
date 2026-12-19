// In the ring: a live text conversation with the hidden buyer. No countdown;
// the clock counts up and the buyer ends the round when a real call would end.
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Body, Button, Head, Label } from '@/components/ui';
import { DIFFICULTIES } from '@/content/drills';
import { stageByKey } from '@/content/playbook';
import { buyerTurn, errorText } from '@/lib/coach';
import { useRound } from '@/lib/round';
import { useStore } from '@/lib/store';
import type { Line } from '@/lib/types';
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

  const log = round?.log ?? [];

  const buyerSpeaks = useCallback(
    async (current: Line[]) => {
      if (!round) return;
      setBusy(true);
      setErr('');
      try {
        const r = await buyerTurn(state.profile!, round.drill, round.difficulty, round.buyer, current);
        const next = [...current, { who: 'buyer' as const, text: r.text }];
        setRound((rd) => (rd ? { ...rd, log: next } : rd));
        if (r.ended) {
          setOver(true);
          setTimeout(() => router.replace('/verdict'), 2200);
        }
      } catch (e) {
        setErr(errorText(e));
      } finally {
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

  const send = () => {
    const t = say.trim();
    if (!t || busy || over) return;
    const next = [...log, { who: 'seller' as const, text: t }];
    setSay('');
    setRound({ ...round, log: next });
    buyerSpeaks(next);
  };

  const end = () => {
    if (!log.some((l) => l.who === 'seller')) {
      setRound(null);
      router.back();
      return;
    }
    setOver(true);
    router.replace('/verdict');
  };

  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  const stages = round.drill.stages.map((k) => stageByKey(k).name).join(', ');

  return (
    <SafeAreaView style={s.page} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.col}>
          <View style={s.top}>
            <View style={{ flex: 1 }}>
              <Label>
                {DIFFICULTIES[round.difficulty - 1].name} / {round.drill.name}
              </Label>
              <Head size="sm">
                {round.buyer.name}, {round.buyer.role}
              </Head>
            </View>
            <Text style={s.clock}>{clock}</Text>
          </View>
          <Label style={{ marginTop: space.sm, lineHeight: 18 }}>
            Find their target, walk-away, alternative and deadline. Scored: {stages}.
          </Label>

          <ScrollView
            ref={scroll}
            style={{ flex: 1 }}
            contentContainerStyle={s.log}
            onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
            keyboardShouldPersistTaps="handled">
            {log.map((m, i) => (
              <View key={i} style={[s.msg, m.who === 'buyer' ? s.buyer : s.seller]}>
                <Label style={{ fontSize: 11 }}>{m.who === 'buyer' ? round.buyer.name.split(' ')[0] : 'You'}</Label>
                <Body>{m.text}</Body>
              </View>
            ))}
            {busy ? (
              <View style={[s.msg, s.buyer]}>
                <Body dim>…</Body>
              </View>
            ) : null}
            {over ? <Label hot>The buyer has ended the conversation. Scoring…</Label> : null}
            {err ? (
              <View>
                <Body style={{ color: color.blaze }}>{err}</Body>
                <Button kind="ghost" title="Try again" onPress={() => buyerSpeaks(log)} />
              </View>
            ) : null}
          </ScrollView>

          <View style={s.composer}>
            <TextInput
              value={say}
              onChangeText={setSay}
              placeholder="Your move…"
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
          <Button kind="ghost" title="End and score" disabled={over} onPress={end} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  col: { flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center', padding: space.lg, paddingBottom: space.sm },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderBottomWidth: 1,
    borderBottomColor: color.line,
    paddingBottom: space.md,
  },
  clock: { fontFamily: font.head, fontSize: 40, color: color.bone },
  log: { paddingVertical: space.md, gap: space.sm },
  msg: { maxWidth: '88%', padding: space.md, borderRadius: radius.md, borderWidth: 1, gap: 2 },
  buyer: { alignSelf: 'flex-start', backgroundColor: color.panel, borderColor: color.line },
  seller: { alignSelf: 'flex-end', backgroundColor: color.blazeDeep, borderColor: color.blazeEdge },
  composer: { flexDirection: 'row', gap: 6, alignItems: 'stretch' },
  input: {
    flex: 1,
    minHeight: 52,
    maxHeight: 140,
    fontFamily: font.body,
    fontSize: 16,
    color: color.bone,
    backgroundColor: color.panel,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.sm,
    padding: space.md,
  },
  send: { justifyContent: 'center', minWidth: 76 },
});
