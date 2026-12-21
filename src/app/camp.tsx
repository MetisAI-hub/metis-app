// This month's camp: one part of the call, a month of work on it, then the
// camp fight. Past camps stay on the rep's record.
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Meter, StatusRow } from '@/components/meter';
import { Screen } from '@/components/screen';
import { Body, Button, Head, Label } from '@/components/ui';
import { DIFFICULTIES, drillById } from '@/content/drills';
import { stageByKey } from '@/content/playbook';
import { CAMP_BAR, CAMP_REDOS, CAMP_ROUNDS, campAt, campDifficulty, campHistory, campStatus, campsWon } from '@/lib/camp';
import { useStore } from '@/lib/store';
import { color, font, radius, space } from '@/theme';

const pct = (n: number, of: number) => Math.min(100, Math.round((n / of) * 100));

export default function Camp() {
  const { state } = useStore();
  const now = Date.now();
  const cs = campStatus(state, now);
  const { camp } = cs;
  const drill = drillById(camp.theme.drill)!;
  const stage = stageByKey(camp.theme.stage);
  const diff = DIFFICULTIES[campDifficulty(state) - 1].name;
  const past = campHistory(state, now);
  const won = campsWon(state);
  const d = new Date(now);
  const next = campAt(d.getFullYear(), d.getMonth() + 1, now);

  const left: string[] = [];
  if (cs.rounds < CAMP_ROUNDS) left.push(`${CAMP_ROUNDS - cs.rounds} more camp ${CAMP_ROUNDS - cs.rounds === 1 ? 'round' : 'rounds'}`);
  if (cs.redos < CAMP_REDOS) left.push(`${CAMP_REDOS - cs.redos} more ${CAMP_REDOS - cs.redos === 1 ? 're-do' : 're-dos'}`);
  if (!cs.lesson) left.push('the lesson');

  return (
    <Screen>
      <StatusRow status={`CAMP / ${camp.month.toUpperCase()}`} dot={false} onLogo={() => router.back()} />
      <View style={{ marginTop: space.lg }}>
        <Head size="xl">{camp.theme.lines[0]}</Head>
        <Head size="xl" style={{ color: color.blaze, marginTop: -14 }}>
          {camp.theme.lines[1]}
        </Head>
      </View>
      <Label hot style={{ marginTop: space.md }}>
        {`${camp.theme.name.toUpperCase()} · ${camp.daysLeft} ${camp.daysLeft === 1 ? 'DAY' : 'DAYS'} LEFT`}
      </Label>
      <Body dim style={{ marginTop: space.sm }}>
        {camp.theme.brief}
      </Body>

      <View style={s.card}>
        <Label>THE MONTH&apos;S WORK</Label>
        <View style={{ gap: 14, marginTop: space.md }}>
          <Meter label={`ROUNDS: ${drill.name.toUpperCase()}`} readout={`${Math.min(cs.rounds, CAMP_ROUNDS)} / ${CAMP_ROUNDS}`} value={pct(cs.rounds, CAMP_ROUNDS)} />
          <Meter label="RE-DOS" readout={`${Math.min(cs.redos, CAMP_REDOS)} / ${CAMP_REDOS}`} value={pct(cs.redos, CAMP_REDOS)} />
          <Meter label={`LESSON: ${stage.name.toUpperCase()}`} readout={cs.lesson ? 'DONE' : 'TO DO'} value={cs.lesson ? 100 : 0} />
        </View>
        {cs.rec.best ? <Label style={{ marginTop: space.md, fontSize: 10.5 }}>{`BEST CAMP ROUND: ${cs.rec.best}`}</Label> : null}
      </View>

      {cs.won ? (
        <View style={[s.card, { borderColor: color.blaze }]}>
          <Label hot>CAMP FIGHT / WON</Label>
          <Head size="md" style={{ marginTop: space.sm }}>
            {`Camp won. ${cs.rec.fight?.score}.`}
          </Head>
          <Body dim style={{ marginTop: space.xs }}>
            {`${camp.theme.name} is on your record for good. Keep training: every round still counts on the ladder.`}
          </Body>
        </View>
      ) : cs.waitUntil ? (
        <View style={s.card}>
          <Label>CAMP FIGHT / NOT THIS TIME</Label>
          <Body big strong style={{ marginTop: space.sm }}>
            {`You scored ${cs.rec.fight?.score}. The camp needs ${CAMP_BAR}.`}
          </Body>
          <Body dim style={{ marginTop: space.xs }}>
            {`It is back on offer in ${Math.max(1, Math.ceil((cs.waitUntil - now) / 3600e3))} hours.`}
          </Body>
        </View>
      ) : cs.ready ? (
        <View style={[s.card, { borderColor: color.blaze }]}>
          <Label hot>CAMP FIGHT / OPEN</Label>
          <Body big strong style={{ marginTop: space.sm }}>
            {`${drill.name} at ${diff} intensity. Score ${CAMP_BAR} or more and the camp is yours.`}
          </Body>
          <Button title="Fight for the camp" onPress={() => router.replace({ pathname: '/agon', params: { camp: '1' } })} />
        </View>
      ) : (
        <View style={s.card}>
          <Label>CAMP FIGHT / LOCKED</Label>
          <Body style={{ marginTop: space.sm }}>
            {`To open it: ${left.join(', ')}.`}
          </Body>
          <Body dim style={{ marginTop: space.xs, fontSize: 14 }}>
            {`The fight is ${drill.name} at ${diff} intensity. Score ${CAMP_BAR} or more to win the camp.`}
          </Body>
        </View>
      )}

      <Button title={`Train: ${drill.name}`} kind={cs.ready ? 'ghost' : 'go'} onPress={() => router.replace({ pathname: '/agon', params: { drill: drill.id } })} />
      {!cs.lesson ? <Button kind="ghost" title={`Take the lesson: ${stage.name}`} onPress={() => router.push(`/lesson/${stage.key}`)} /> : null}
      <Button kind="ghost" title="This camp's ladder" onPress={() => router.replace({ pathname: '/ladder', params: { board: 'month' } })} />

      <View style={[s.between, { marginTop: space.xxl }]}>
        <Label>YOUR CAMPS</Label>
        <Label style={{ color: color.bone }}>{`${won} WON`}</Label>
      </View>
      {past.length === 0 ? (
        <Body dim style={{ marginTop: space.sm }}>
          {cs.won ? 'One camp, one win. The next one opens on the 1st.' : 'This is your first camp. Win it and it starts your record.'}
        </Body>
      ) : (
        past.map(({ camp: c, rec }) => (
          <View key={c.key} style={s.row}>
            <View style={{ flex: 1 }}>
              <Text style={s.name}>{c.theme.name}</Text>
              <Label style={{ fontSize: 10.5, marginTop: 2 }}>{`${c.month.toUpperCase()} · ${rec.rounds} ${rec.rounds === 1 ? 'ROUND' : 'ROUNDS'}`}</Label>
            </View>
            <Label hot={!!rec.fight?.won}>{rec.fight ? `${rec.fight.won ? 'WON' : 'LOST'} ${rec.fight.score}` : 'NO FIGHT'}</Label>
          </View>
        ))
      )}

      <Label style={{ marginTop: space.xl }}>{`NEXT CAMP / ${next.month.toUpperCase()}`}</Label>
      <Body dim style={{ marginTop: space.xs }}>
        {`${next.theme.name}. ${next.theme.brief}`}
      </Body>

      <Button kind="ghost" title="Back" onPress={() => router.back()} />
      <View style={{ height: space.xl }} />
    </Screen>
  );
}

const s = StyleSheet.create({
  card: { marginTop: space.lg, backgroundColor: color.panel, borderWidth: 1, borderColor: color.line, borderRadius: radius.md, padding: space.lg },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderTopWidth: 1, borderTopColor: color.line, marginTop: space.sm },
  name: { fontFamily: font.head, fontSize: 24, color: color.bone, textTransform: 'uppercase' },
});
