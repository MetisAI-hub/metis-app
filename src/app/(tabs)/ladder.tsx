// The Ladder key: where you stand. Your rank and this month's camp as two tiles,
// then the board of every rep who joined, this week or this camp. Points come
// from scored rounds and re-dos; the coach adds them.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Field } from '@/components/field';
import { StatusRow } from '@/components/meter';
import { Screen } from '@/components/screen';
import { Body, Button, Head, Label, Segmented } from '@/components/ui';
import { CAMP_ROUNDS, campStatus } from '@/lib/camp';
import { boardDates, cleanHandle, HANDLE_RULE, joinLadder, ladderErrorText, leaveLadder, useBoard, type Period } from '@/lib/ladder';
import { track } from '@/lib/observe';
import { RANKS, rankOf } from '@/lib/rank';
import { useStore } from '@/lib/store';
import { live } from '@/lib/supabase';
import { color, font, radius, space } from '@/theme';

const PERIODS = [
  { id: 'week', name: 'This week' },
  { id: 'month', name: 'This camp' },
] as const;

export default function Ladder() {
  const { state, update } = useStore();
  const params = useLocalSearchParams<{ board?: string }>();
  const [period, setPeriod] = useState<Period>(params.board === 'month' ? 'month' : 'week');
  const belt = rankOf(state);
  const { board, err, reload } = useBoard(period, belt);
  const [handle, setHandle] = useState(state.handle ?? '');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [sure, setSure] = useState(false);
  const cs = campStatus(state);
  const camp = cs.camp;

  // Another screen can ask for a board ("This camp's ladder").
  const [asked, setAsked] = useState(params.board);
  if (params.board !== asked) {
    setAsked(params.board);
    if (params.board === 'month' || params.board === 'week') setPeriod(params.board);
  }

  // The account knows the handle; keep the phone's copy in step with it.
  const serverHandle = board ? board.me.handle : undefined;
  useEffect(() => {
    if (serverHandle === undefined) return;
    if ((serverHandle ?? undefined) !== state.handle) update((s) => ({ ...s, handle: serverHandle ?? undefined }));
    if (serverHandle && !editing) setHandle(serverHandle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverHandle]);

  const joined = !!board?.me.handle;
  const me = board?.me;
  const inTop = !!board?.rows.some((r) => r.me);

  const join = async () => {
    const h = cleanHandle(handle);
    if (!HANDLE_RULE.test(h)) {
      setMsg('Use 3 to 16 letters or numbers. Spaces, dots, dashes and underscores are fine in the middle.');
      return;
    }
    setBusy(true);
    setMsg('');
    try {
      const res = await joinLadder(h, belt);
      if (res === 'ok') {
        if (!joined) track('ladder_joined');
        update((s) => ({ ...s, handle: h }));
        setEditing(false);
      } else {
        setMsg(
          res === 'taken'
            ? 'That handle is taken. Try another.'
            : res === 'blocked'
              ? 'That handle is not allowed on the board. Pick another.'
              : 'That handle will not work. Use letters and numbers.',
        );
      }
    } catch (e) {
      setMsg(ladderErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  const leave = async () => {
    if (!sure) return setSure(true);
    setBusy(true);
    setMsg('');
    try {
      await leaveLadder();
      update((s) => ({ ...s, handle: undefined }));
      setHandle('');
      setSure(false);
    } catch (e) {
      setMsg(ladderErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <StatusRow status={period === 'week' ? 'LADDER / THIS WEEK' : `LADDER / ${camp.theme.name.toUpperCase()}`} dot={false} />
      <View style={{ marginTop: space.lg }}>
        <Head size="hero">Climb</Head>
        <Head size="hero" style={{ color: color.blaze, marginTop: -26 }}>
          the ladder.
        </Head>
      </View>
      <Body dim style={{ marginTop: space.md }}>
        Every scored round and re-do earns points. Harder buyers earn more. The board starts again every Monday, and every camp.
      </Body>

      <View style={s.tiles}>
        <Pressable onPress={() => router.push('/ranks')} accessibilityRole="button" accessibilityLabel="Your rank" style={({ pressed }) => [s.tile, pressed && { opacity: 0.8 }]}>
          <View style={s.tileTop}>
            <Label>RANK</Label>
            <Label style={{ color: color.bone }}>{`${belt + 1} OF ${RANKS.length} ›`}</Label>
          </View>
          <Text style={[s.tileName, { color: color.blaze }]} numberOfLines={1} adjustsFontSizeToFit>
            {RANKS[belt].name}
          </Text>
          <Label style={{ marginTop: 2 }}>TITLE FIGHTS</Label>
        </Pressable>
        <Pressable onPress={() => router.push('/camp')} accessibilityRole="button" accessibilityLabel="This month's camp" style={({ pressed }) => [s.tile, pressed && { opacity: 0.8 }]}>
          <View style={s.tileTop}>
            <Label>CAMP</Label>
            <Label style={{ color: color.bone }}>{`${camp.daysLeft}D LEFT ›`}</Label>
          </View>
          <Text style={s.tileName} numberOfLines={1} adjustsFontSizeToFit>
            {camp.theme.name}
          </Text>
          <Label hot={cs.won || cs.ready} style={{ marginTop: 2 }}>
            {cs.won ? 'CAMP WON' : cs.ready ? 'FIGHT OPEN' : `${Math.min(cs.rounds, CAMP_ROUNDS)} / ${CAMP_ROUNDS} ROUNDS`}
          </Label>
        </Pressable>
      </View>

      <View style={{ marginTop: space.lg }}>
        <Segmented items={PERIODS} value={period} onChange={(p) => setPeriod(p)} columns={2} />
      </View>

      {board ? (
        <Label style={{ marginTop: space.lg }}>
          {`${boardDates(board)} · ${board.total} ON THE BOARD`}
          {!live ? ' · SAMPLE' : ''}
        </Label>
      ) : null}

      {err && !board ? (
        <View style={s.card}>
          <Body dim>{err}</Body>
          <Button kind="ghost" title="Try again" onPress={reload} />
        </View>
      ) : null}

      {board && joined && !editing ? (
        <View style={[s.card, s.mine]}>
          <Text style={s.minePos}>{me?.pos ? `#${me.pos}` : '--'}</Text>
          <View style={{ flex: 1 }}>
            <Label hot>YOU / {RANKS[belt].name.toUpperCase()}</Label>
            <Text style={s.mineName} numberOfLines={1}>
              {me?.handle}
            </Text>
            <Body dim style={{ fontSize: 14 }}>
              {me?.pos
                ? `${me.points} points from ${me.rounds} ${me.rounds === 1 ? 'round' : 'rounds'}.`
                : `No points yet ${period === 'week' ? 'this week' : 'this camp'}. One round puts you on the board.`}
            </Body>
          </View>
        </View>
      ) : null}

      {board && (!joined || editing) ? (
        <View style={[s.card, { borderColor: color.blaze }]}>
          <Label hot>{joined ? 'CHANGE YOUR HANDLE' : 'JOIN THE LADDER'}</Label>
          <Body dim style={{ marginTop: space.xs, marginBottom: space.sm }}>
            {joined
              ? 'Your points stay with you.'
              : `Pick a handle. Other reps see only that, your rank and your points. No real name needed.${me && me.points > 0 ? ` You have ${me.points} points waiting.` : ''}`}
          </Body>
          <Field label="Your handle" value={handle} onChange={setHandle} placeholder="e.g. closer_kate" />
          <Button title={busy ? 'Saving…' : joined ? 'Save handle' : 'Join the ladder'} disabled={busy} onPress={join} />
          {editing ? <Button kind="ghost" title="Cancel" onPress={() => { setEditing(false); setMsg(''); setHandle(me?.handle ?? ''); }} /> : null}
          {msg ? <Body style={{ color: color.blaze, marginTop: space.sm }}>{msg}</Body> : null}
        </View>
      ) : null}

      {board ? (
        <View style={{ marginTop: space.lg }}>
          {board.rows.length === 0 ? (
            <Body dim>{`Nobody is on the board yet ${period === 'week' ? 'this week' : 'this camp'}. The first round takes first place.`}</Body>
          ) : (
            board.rows.map((r) => (
              <View key={`${r.pos}-${r.handle}`} style={[s.row, r.me && s.rowMe]}>
                <Text style={[s.pos, r.pos <= 3 && { color: color.bone }, r.pos === 1 && { color: color.blaze }]}>{String(r.pos).padStart(2, '0')}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[s.name, r.me && { color: color.blaze }]} numberOfLines={1}>
                    {r.handle}
                  </Text>
                  <Label style={{ fontSize: 10.5, marginTop: 2 }}>{`${RANKS[Math.min(r.belt, RANKS.length - 1)].name.toUpperCase()} · ${r.rounds} ${r.rounds === 1 ? 'ROUND' : 'ROUNDS'} · BEST ${r.best}`}</Label>
                </View>
                <Text style={s.pts}>{r.points}</Text>
              </View>
            ))
          )}
          {joined && me?.pos && !inTop ? (
            <View style={[s.row, s.rowMe, { marginTop: space.md }]}>
              <Text style={s.pos}>{me.pos}</Text>
              <View style={{ flex: 1 }}>
                <Text style={[s.name, { color: color.blaze }]} numberOfLines={1}>
                  {me.handle}
                </Text>
                <Label style={{ fontSize: 10.5, marginTop: 2 }}>YOU</Label>
              </View>
              <Text style={s.pts}>{me.points}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={s.card}>
        <Label>HOW POINTS WORK</Label>
        <Body dim style={{ marginTop: space.xs, fontSize: 14 }}>
          A round earns its score. Pro buyers pay 1.25 times, Champion buyers 1.5 times. A re-do earns 15 if it lands, 8 if it is closer, 3 if it misses. Up to 10 rounds and 10 re-dos count each day.
        </Body>
      </View>

      <Button title="Step into the Agon" onPress={() => router.push('/agon')} />
      {board && joined && !editing ? (
        <>
          <Button kind="ghost" title="Change my handle" onPress={() => { setEditing(true); setSure(false); setMsg(''); }} />
          <Button kind="ghost" title={sure ? 'Tap again: take me off the ladder' : 'Leave the ladder'} disabled={busy} onPress={leave} />
          {msg ? <Body style={{ color: color.blaze, marginTop: space.sm }}>{msg}</Body> : null}
        </>
      ) : null}
      <View style={{ height: space.xl }} />
    </Screen>
  );
}

const s = StyleSheet.create({
  card: { marginTop: space.lg, backgroundColor: color.panel, borderWidth: 1, borderColor: color.line, borderRadius: radius.md, padding: space.lg },
  tiles: { flexDirection: 'row', gap: space.sm, marginTop: space.lg },
  tile: { flex: 1, backgroundColor: color.panel, borderWidth: 1, borderColor: color.line, borderRadius: radius.md, padding: space.md },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tileName: { fontFamily: font.head, fontSize: 26, color: color.bone, textTransform: 'uppercase', marginTop: space.sm },
  mine: { flexDirection: 'row', alignItems: 'center', gap: space.lg, borderColor: color.blaze },
  minePos: { fontFamily: font.head, fontSize: 56, color: color.blaze },
  mineName: { fontFamily: font.head, fontSize: 28, color: color.bone, textTransform: 'uppercase', marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderTopWidth: 1, borderTopColor: color.line },
  rowMe: { borderWidth: 1, borderTopWidth: 1, borderColor: color.blaze, borderTopColor: color.blaze, borderRadius: radius.md, paddingHorizontal: space.md, backgroundColor: color.panel },
  pos: { fontFamily: font.monoBold, fontSize: 14, color: color.dim, width: 28 },
  name: { fontFamily: font.bodySemi, fontSize: 16, color: color.bone },
  pts: { fontFamily: font.monoBold, fontSize: 18, color: color.bone },
});
