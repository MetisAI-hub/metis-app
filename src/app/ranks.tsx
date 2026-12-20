// The ranks: what each one means, what it takes to fight for the next, and how
// Form works. Rank only goes up. Form is how sharp you are this week.
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { MiniDial, StatusRow } from '@/components/meter';
import { Screen } from '@/components/screen';
import { Body, Button, Head, Label, Segmented } from '@/components/ui';
import { DIFFICULTIES } from '@/content/drills';
import { formNow, RANKS, TITLE, titleStatus } from '@/lib/rank';
import { useStore } from '@/lib/store';
import { color, font, radius, space } from '@/theme';

export default function Ranks() {
  const { state, update } = useStore();
  const ts = titleStatus(state);
  const fn = formNow(state);

  return (
    <Screen>
      <StatusRow status="RANKS / THE LADDER" dot={false} onLogo={() => router.back()} />
      <View style={{ marginTop: space.lg }}>
        <Head size="hero">Earn</Head>
        <Head size="hero" style={{ color: color.blaze, marginTop: -26 }}>
          the belt.
        </Head>
      </View>
      <Body dim style={{ marginTop: space.md }}>
        Rank only goes up, and only by winning a title fight. Form is how sharp you are right now, and it slips when you stop training.
      </Body>

      <View style={s.formRow}>
        <MiniDial value={fn.value} size={112} />
        <View style={{ flex: 1 }}>
          <Label>YOUR FORM</Label>
          <Body style={{ marginTop: space.xs }}>
            {fn.value == null
              ? 'Fight your first round to set it.'
              : fn.slip > 0
                ? `${fn.value}, down ${fn.slip} after ${fn.daysOff} days off.`
                : `${fn.value}. Holding.`}
          </Body>
          <Body dim style={{ marginTop: space.xs, fontSize: 14 }}>
            Two rest days are free. After that it drops 3 a day, never more than 30. One round stops the slide.
          </Body>
        </View>
      </View>

      {state.tester ? (
        <View style={s.tester}>
          <Label hot>TESTER ACCOUNT</Label>
          <Body dim style={{ marginTop: space.xs, fontSize: 14 }}>
            Every title fight is open for you. Set your rank to see any rung of the ladder.
          </Body>
          <View style={{ marginTop: space.md }}>
            <Segmented
              items={RANKS.map((r, i) => ({ id: i, name: r.name }))}
              value={ts.rank}
              onChange={(i) => update((x) => ({ ...x, rank: i, lastTitle: undefined }))}
              columns={3}
            />
          </View>
        </View>
      ) : null}

      <Label style={{ marginTop: space.xl }}>THE LADDER</Label>
      {RANKS.map((r, i) => {
        const mine = i === ts.rank;
        const done = i < ts.rank;
        const req = i > 0 ? TITLE[i - 1] : null;
        return (
          <View key={r.name} style={[s.rank, mine && s.rankMine]}>
            <View style={s.rankHead}>
              <Text style={[s.n, (mine || done) && { color: color.bone }]}>{String(i + 1).padStart(2, '0')}</Text>
              <Text style={[s.name, mine && { color: color.blaze }, !mine && !done && { color: color.dim }]}>{r.name}</Text>
              {mine ? <Label hot>YOU</Label> : done ? <Label>WON</Label> : null}
            </View>
            <Body dim style={{ marginTop: 4 }}>
              {r.line}
            </Body>
            {req ? (
              <Label style={{ marginTop: space.sm, fontSize: 10.5 }}>
                {`TITLE FIGHT: ${req.rounds} ROUNDS · FORM ${req.form} · ${DIFFICULTIES[req.difficulty - 1].name.toUpperCase()} · SCORE ${req.bar}+`}
              </Label>
            ) : (
              <Label style={{ marginTop: space.sm, fontSize: 10.5 }}>WHERE EVERYONE STARTS</Label>
            )}
          </View>
        );
      })}

      {!ts.top && ts.ready ? (
        <Button title={`Fight for ${RANKS[ts.next].name}`} onPress={() => router.replace({ pathname: '/agon', params: { title: '1' } })} />
      ) : null}
      <Body dim style={{ marginTop: space.lg, fontSize: 14 }}>
        A title fight is the full call, start to finish. Lose it and you can fight for it again the next day.
      </Body>
      <Button kind="ghost" title="Back" onPress={() => router.back()} />
    </Screen>
  );
}

const s = StyleSheet.create({
  formRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    marginTop: space.xl,
    backgroundColor: color.panel,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.md,
    padding: space.lg,
  },
  tester: { marginTop: space.xl, borderWidth: 1, borderColor: color.blaze, borderRadius: radius.md, padding: space.lg },
  rank: { marginTop: space.sm, borderWidth: 1, borderColor: color.line, borderRadius: radius.md, padding: space.lg },
  rankMine: { borderColor: color.blaze, backgroundColor: color.panel },
  rankHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  n: { fontFamily: font.mono, fontSize: 12, color: color.dim },
  name: { flex: 1, fontFamily: font.head, fontSize: 30, color: color.bone, textTransform: 'uppercase' },
});
