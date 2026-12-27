// Agon fight card: pick the fight, the opponent and the intensity, then Metis
// builds a buyer who is hiding a target, a walk-away, an alternative and a deadline.
// An opponent is a buyer type with its own way of fighting; ranks open the harder ones.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Field } from '@/components/field';
import { StatusRow } from '@/components/meter';
import { Screen } from '@/components/screen';
import { Body, Button, Head, Label } from '@/components/ui';
import { DIFFICULTIES, DRILLS, drillById, FOES, type DrillId } from '@/content/drills';
import { OPPONENT_BAR, OPPONENTS, opponentById, type OpponentId } from '@/content/opponents';
import { stageByKey } from '@/content/playbook';
import { errorText, live, makeBuyer } from '@/lib/coach';
import { CAMP_BAR, campDifficulty, campStatus } from '@/lib/camp';
import { useRound } from '@/lib/round';
import { rankOf, RANKS, TITLE, TITLE_DRILL, titleStatus } from '@/lib/rank';
import { track } from '@/lib/observe';
import { useMembership } from '@/lib/purchases';
import { todaysDrill, useStore } from '@/lib/store';
import { color, font, radius, space } from '@/theme';

const TICKS = 36;

export default function Agon() {
  const { state } = useStore();
  const { setRound } = useRound();
  const params = useLocalSearchParams<{ drill?: string; title?: string; camp?: string }>();
  const [pick, setPick] = useState<DrillId>(todaysDrill(state).drill.id);
  const [diff, setDiff] = useState<1 | 2 | 3>(1);
  const [opp, setOpp] = useState<OpponentId | null>(null);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    const d = params.drill && drillById(params.drill);
    if (d) setPick(d.id);
  }, [params.drill]);

  // A title fight: the full call at the rank's intensity, only when it is earned.
  const membership = useMembership();
  const ts = titleStatus(state);
  const title = params.title === '1' && !ts.top && ts.ready ? ts.next : null;
  useEffect(() => {
    if (title != null) {
      setPick(TITLE_DRILL);
      setDiff(TITLE[title - 1].difficulty);
    }
  }, [title]);

  // The camp fight: this month's camp drill, only once the month's work is done.
  const cs = campStatus(state);
  const camp = title == null && params.camp === '1' && cs.ready ? cs.camp : null;
  const campKey = camp?.key;
  const campDiff = campDifficulty(state);
  useEffect(() => {
    if (camp) {
      setPick(camp.theme.drill);
      setDiff(campDiff);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campKey, campDiff]);

  const drill = drillById(pick)!;
  const mine = state.history.filter((h) => h.drill === pick);
  const best = mine.length ? Math.max(...mine.map((h) => h.score)) : null;
  // Title fights, camp fights and tomorrow's real buyer take no opponent.
  const rank = rankOf(state);
  const open = (o: (typeof OPPONENTS)[number]) => state.tester || rank >= o.rank;
  const picked = title == null && !camp && pick !== 'rehearse' ? opponentById(opp) : undefined;
  const opponent = picked && open(picked) ? picked : undefined;
  const foe = (opponent ? opponent.name : FOES[pick]).split(' ');
  const foeLines = foe.length > 1 ? [foe.slice(0, -1).join(' '), foe.at(-1)!] : foe;

  const start = async () => {
    if (!membership.active) {
      router.push('/paywall');
      return;
    }
    // Ask before anything goes to the outside AI services. Asked once; the answer is kept on the account.
    if (live && !state.aiOk) {
      router.push('/consent');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const buyer = await makeBuyer(state.profile!, drill, pick === 'rehearse' ? notes : undefined, opponent?.id);
      setRound({ drill, difficulty: diff, buyer, log: [], startedAt: Date.now(), title: title ?? undefined, camp: camp?.key, opponent: opponent?.id });
      track('round_started', { drill: drill.id, difficulty: diff, title: title != null, camp: camp != null, opponent: opponent?.id ?? 'any' });
      router.push('/ring');
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const rows: [string, string][] = [
    ['THE DRILL', drill.name],
    ['SCORED ON', drill.stages.map((k) => stageByKey(k).name).join(', ')],
    ['YOUR LAST BOUT', mine[0] ? String(mine[0].score) : 'None yet'],
    ['YOUR RECORD', mine.length ? `${mine.length} round${mine.length === 1 ? '' : 's'}, best ${best}` : 'No rounds yet'],
  ];
  const fill = Math.round((diff / 3) * TICKS) - 2;

  return (
    <Screen>
      <StatusRow status={title != null ? 'AGON / TITLE FIGHT' : camp ? 'AGON / CAMP FIGHT' : 'AGON / FIGHT CARD'} dot={false} />

      <View style={{ marginTop: space.lg }}>
        <Head size="hero">
          You <Head size="hero" style={{ color: color.blaze }}>vs</Head>
        </Head>
        {foeLines.map((l) => (
          <Head key={l} size="xl" style={{ marginTop: -14 }}>
            {l}
          </Head>
        ))}
      </View>
      <Body dim style={{ marginTop: space.md }}>
        {opponent ? opponent.hint : drill.pitch}
      </Body>

      <View style={{ marginTop: space.lg }}>
        {rows.map(([k, v]) => (
          <View key={k} style={s.row}>
            <Text style={s.rowK}>{k}</Text>
            <Text style={s.rowV}>{v}</Text>
          </View>
        ))}
      </View>

      {!live ? (
        <View style={s.demo}>
          <Label hot>DEMO BUYER</Label>
          <Body dim style={{ marginTop: space.xs }}>
            The real coach is not connected, so a scripted buyer stands in.
          </Body>
        </View>
      ) : null}

      {title != null ? (
        <View style={s.titleCard}>
          <Label hot>TITLE FIGHT / FOR {RANKS[title].name.toUpperCase()}</Label>
          <Body big strong style={{ marginTop: space.sm }}>
            {`The full call at ${DIFFICULTIES[diff - 1].name} intensity. Score ${TITLE[title - 1].bar} or more and the rank is yours for good.`}
          </Body>
        </View>
      ) : camp ? (
        <View style={s.titleCard}>
          <Label hot>CAMP FIGHT / {camp.theme.name.toUpperCase()}</Label>
          <Body big strong style={{ marginTop: space.sm }}>
            {`${drill.name} at ${DIFFICULTIES[diff - 1].name} intensity. Score ${CAMP_BAR} or more and the camp is yours.`}
          </Body>
        </View>
      ) : (
        <>
        <Label style={{ marginTop: space.xl }}>THE FIGHT</Label>
        <View style={s.chips}>
          {DRILLS.map((d) => {
            const on = d.id === pick;
            return (
              <Pressable
                key={d.id}
                onPress={() => setPick(d.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={({ pressed }) => [s.chip, on && s.chipOn, pressed && { opacity: 0.75 }]}>
                <Text style={[s.chipText, on && { color: color.bg }]} numberOfLines={2}>
                  {d.name}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {pick === 'rehearse' ? (
          <Field
            label="Notes on tomorrow's real buyer"
            value={notes}
            onChange={setNotes}
            multiline
            placeholder="Who they are, what they said last time, what you want from the call"
          />
        ) : null}

        {pick !== 'rehearse' ? (
          <>
            <View style={[s.between, { marginTop: space.xl }]}>
              <Label>THE OPPONENT</Label>
              <Label>{`${OPPONENTS.filter((o) => (state.beaten?.[o.id]?.best ?? 0) >= OPPONENT_BAR).length} OF ${OPPONENTS.length} BEATEN`}</Label>
            </View>
            <View style={{ marginTop: space.sm }}>
              <Pressable
                onPress={() => setOpp(null)}
                accessibilityRole="button"
                accessibilityState={{ selected: !opponent }}
                style={({ pressed }) => [s.opp, !opponent && s.oppOn, pressed && { opacity: 0.75 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={s.oppName}>Anyone</Text>
                  <Text style={s.oppLine}>A buyer built from your corner.</Text>
                </View>
              </Pressable>
              {OPPONENTS.map((o) => {
                const on = opponent?.id === o.id;
                const can = open(o);
                const best = state.beaten?.[o.id]?.best;
                const won = (best ?? 0) >= OPPONENT_BAR;
                return (
                  <Pressable
                    key={o.id}
                    disabled={!can}
                    onPress={() => setOpp(o.id)}
                    accessibilityRole="button"
                    accessibilityLabel={o.name}
                    accessibilityState={{ selected: on, disabled: !can }}
                    style={({ pressed }) => [s.opp, on && s.oppOn, !can && { opacity: 0.45 }, pressed && { opacity: 0.75 }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.oppName}>{o.name}</Text>
                      <Text style={s.oppLine}>{o.line}</Text>
                    </View>
                    <Text style={[s.oppTag, won && { color: color.blaze }]}>
                      {!can ? `OPENS AT ${RANKS[o.rank].name.toUpperCase()}` : won ? `BEATEN ${best}` : best != null ? `BEST ${best}` : 'NOT FOUGHT'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : null}

        <View style={[s.between, { marginTop: space.xl }]}>
          <Label>INTENSITY</Label>
          <Label style={{ color: color.bone, fontFamily: font.monoBold }}>{DIFFICULTIES[diff - 1].name.toUpperCase()}</Label>
        </View>
        <View style={s.intensity}>
          <View style={s.ticks} pointerEvents="none">
            {Array.from({ length: TICKS }, (_, i) => (
              <View key={i} style={[s.tick, i < fill && { backgroundColor: color.bone }, i === fill && s.marker]} />
            ))}
          </View>
          <View style={StyleSheet.absoluteFill}>
            <View style={{ flex: 1, flexDirection: 'row' }}>
              {DIFFICULTIES.map((d) => (
                <Pressable
                  key={d.id}
                  onPress={() => setDiff(d.id as 1 | 2 | 3)}
                  accessibilityRole="button"
                  accessibilityLabel={d.name}
                  style={{ flex: 1 }}
                />
              ))}
            </View>
          </View>
        </View>
        <View style={s.between}>
          {DIFFICULTIES.map((d) => (
            <Pressable key={d.id} onPress={() => setDiff(d.id as 1 | 2 | 3)} hitSlop={8}>
              <Label hot={d.id === diff}>{d.name.toUpperCase()}</Label>
            </Pressable>
          ))}
        </View>
        <Body dim style={{ marginTop: space.sm, fontSize: 14 }}>
          {DIFFICULTIES[diff - 1].hint}
        </Body>
        </>
      )}

      <Button title={busy ? 'Building your buyer…' : title != null ? 'Fight for the title' : camp ? 'Fight for the camp' : 'Ring the bell'} disabled={busy} onPress={start} />
      {err ? <Body style={{ color: color.blaze, marginTop: space.sm }}>{err}</Body> : null}
      <View style={{ height: space.xl }} />
    </Screen>
  );
}

const s = StyleSheet.create({
  titleCard: { marginTop: space.xl, borderWidth: 1, borderColor: color.blaze, borderRadius: radius.md, padding: space.lg, backgroundColor: color.panel },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space.lg, paddingVertical: 12, borderTopWidth: 1, borderTopColor: color.line },
  rowK: { fontFamily: font.mono, fontSize: 11, letterSpacing: 2, color: color.dim },
  rowV: { flex: 1, textAlign: 'right', fontFamily: font.bodyMid, fontSize: 14, color: color.bone },
  demo: { marginTop: space.lg, borderWidth: 1, borderColor: color.blazeEdge, backgroundColor: color.blazeDeep, borderRadius: radius.md, padding: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: space.sm },
  chip: {
    flexBasis: '48%',
    flexGrow: 1,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.line,
    borderBottomWidth: 3,
    borderBottomColor: '#050505',
    backgroundColor: color.panel,
  },
  chipOn: { backgroundColor: color.bone, borderColor: color.bone, borderBottomColor: '#B8B4AA' },
  chipText: { fontFamily: font.monoBold, fontSize: 11, letterSpacing: 1, color: color.bone, textTransform: 'uppercase' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  opp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 56,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    marginBottom: 6,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.panel,
  },
  oppOn: { borderColor: color.bone },
  oppName: { fontFamily: font.bodyMid, fontSize: 15, color: color.bone },
  oppLine: { fontFamily: font.body, fontSize: 13, color: color.dim, marginTop: 2 },
  oppTag: { fontFamily: font.mono, fontSize: 10, letterSpacing: 1.5, color: color.dim },
  intensity: { height: 28, justifyContent: 'center', marginVertical: space.sm },
  ticks: { flexDirection: 'row', gap: 3, height: 16, alignItems: 'center' },
  tick: { flex: 1, height: 16, borderRadius: 1, backgroundColor: '#3A3835' },
  marker: { backgroundColor: color.blaze, height: 26, borderRadius: 2 },
});
