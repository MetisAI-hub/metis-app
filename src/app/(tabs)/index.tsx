// Home: today's form across the seven stages, the drill Metis has set, the
// week's if-then plan and the principle of the day.
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { FormDial } from '@/components/form-dial';
import { Screen } from '@/components/screen';
import { Body, Button, Card, Head, Label, Ticks } from '@/components/ui';
import { drillById } from '@/content/drills';
import { PRINCIPLES, STAGES, type StageKey } from '@/content/playbook';
import { formScore, stageScore, todaysDrill, useStore, weakest } from '@/lib/store';
import { color, font, space } from '@/theme';

export default function Home() {
  const { state } = useStore();
  const form = formScore(state);
  const w = weakest(state);
  const today = todaysDrill(state);
  const values = Object.fromEntries(STAGES.map((s) => [s.key, stageScore(state, s.key)])) as Record<StageKey, number | null>;
  const rounds = state.history.length;
  const day = Math.floor(Date.now() / 864e5) % PRINCIPLES.length;
  const p = PRINCIPLES[day];
  const date = new Date().toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase();

  return (
    <Screen>
      <View style={s.top}>
        <Label>{date}</Label>
        <Pressable onPress={() => router.push('/onboarding')} accessibilityRole="button" hitSlop={10}>
          <Label>EDIT CORNER</Label>
        </Pressable>
      </View>

      {(form == null ? ['Day one.'] : form < 50 ? ['Building.'] : form < 75 || rounds < 5 ? ['Sharp.', 'Not done.'] : ['Dangerous.']).map(
        (line, i) => (
          <Head key={line} size="xl" style={{ marginTop: i ? -20 : space.md }}>
            {line}
          </Head>
        ),
      )}
      <Body dim>{[state.profile?.sell, state.profile?.who].filter(Boolean).join('. ')}</Body>

      <FormDial
        values={values}
        weakest={w?.key ?? null}
        form={form}
        caption={form == null ? 'NO ROUNDS YET' : `${rounds} ROUND${rounds === 1 ? '' : 'S'} ON THE BOARD`}
      />

      <Card hot>
        <Label hot>TODAY&apos;S DRILL</Label>
        <Head size="md" style={{ marginTop: space.xs }}>
          {today.drill.name}
        </Head>
        <Body dim style={{ marginTop: space.xs }}>
          {today.why}
        </Body>
        <Button title="Into the ring" onPress={() => router.push({ pathname: '/agon', params: { drill: today.drill.id } })} />
      </Card>

      <Head size="sm" style={{ marginTop: space.xxl, marginBottom: space.sm }}>
        The method
      </Head>
      {STAGES.map((st, i) => {
        const v = values[st.key];
        const target = v != null && (w?.key === st.key || v < 50);
        return (
          <Pressable
            key={st.key}
            onPress={() => router.push(`/stage/${st.key}`)}
            accessibilityRole="button"
            style={({ pressed }) => [s.stage, pressed && { opacity: 0.7 }]}>
            <Head size="sm" style={{ color: color.dim, width: 26 }}>
              {String(i + 1)}
            </Head>
            <View style={{ flex: 1 }}>
              <Body strong>
                {st.name}
              </Body>
              {v == null ? <Body dim style={{ fontSize: 13 }}>Not scored yet</Body> : <Ticks n={v} target={target} />}
            </View>
            <Label hot={target}>{v == null ? '--' : `${target ? 'TARGET ' : ''}${v}`}</Label>
          </Pressable>
        );
      })}

      <Card>
        <Label>THIS WEEK&apos;S IF-THEN PLAN</Label>
        <Body big style={{ marginTop: space.xs }}>
          {state.plan || 'Finish a round and Metis will set one.'}
        </Body>
      </Card>

      <Card>
        <Label>PRINCIPLE {day + 1}</Label>
        <Body big strong style={{ marginTop: space.xs }}>
          {p.text}
        </Body>
        <Label style={{ marginTop: space.xs }}>{p.source}</Label>
      </Card>

      {rounds ? (
        <>
          <Head size="sm" style={{ marginTop: space.xxl }}>
            Last rounds
          </Head>
          {state.history.slice(0, 6).map((h) => (
            <View key={h.at} style={s.hist}>
              <Body style={{ flex: 1 }}>
                {new Date(h.at).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })} · {drillById(h.drill)?.name}
              </Body>
              <Label style={{ fontFamily: font.monoBold, color: color.bone }}>{h.score}</Label>
            </View>
          ))}
        </>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: color.line,
    paddingBottom: space.md,
  },
  stage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: 4,
    backgroundColor: color.panel,
    marginBottom: 4,
  },
  hist: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: color.line,
    paddingVertical: space.sm,
  },
});
