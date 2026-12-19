// One chapter of the method: goal, moves, what Metis flags, the line, and a
// button straight into the drill for that stage.
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Screen } from '@/components/screen';
import { Body, Button, Card, Head, Label, Quote, Tag, Ticks } from '@/components/ui';
import { STAGES, type StageKey } from '@/content/playbook';
import { drillFor, stageScore, useStore } from '@/lib/store';
import { color, space } from '@/theme';

export default function StageChapter() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const { state } = useStore();
  const i = STAGES.findIndex((s) => s.key === key);
  const s = STAGES[i] ?? STAGES[0];
  const v = stageScore(state, s.key as StageKey);
  const drill = drillFor(s.key);

  return (
    <Screen>
      <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={12}>
        <Label>‹ BACK</Label>
      </Pressable>
      <Label style={{ marginTop: space.lg }}>
        STAGE {i + 1} OF 7 / {s.name}
      </Label>
      <Head size="xl" style={{ marginTop: space.xs }}>
        {s.greek}
      </Head>
      {v != null ? (
        <View style={{ marginTop: space.sm }}>
          <Label>YOUR SCORE {v}</Label>
          <Ticks n={v} target={v < 50} />
        </View>
      ) : null}

      <Card hot>
        <Label hot>THE GOAL</Label>
        <Body big strong style={{ marginTop: space.xs }}>
          {s.goal}
        </Body>
      </Card>

      <Label style={{ marginTop: space.xl }}>THE MOVES</Label>
      {s.moves.map((m, n) => (
        <View key={n} style={{ flexDirection: 'row', gap: space.md, marginTop: space.sm }}>
          <Head size="sm" style={{ color: color.blaze, width: 20 }}>
            {String(n + 1)}
          </Head>
          <Body style={{ flex: 1 }}>{m}</Body>
        </View>
      ))}

      <Label style={{ marginTop: space.xl, marginBottom: space.sm }}>METIS FLAGS</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {s.flags.map((f) => (
          <Tag key={f}>{f}</Tag>
        ))}
      </View>

      <Label style={{ marginTop: space.xl }}>THE LINE</Label>
      <Quote>{s.line}</Quote>
      <Label style={{ marginTop: space.xs }}>FROM: {s.source}</Label>

      {s.key === 'exam' ? (
        <Card>
          <Label>HOW IT IS SCORED</Label>
          <Body style={{ marginTop: space.xs }}>
            Every time you re-do the moment you lost a buyer in Agon, Examine goes up. Four re-dos a week keeps it full.
          </Body>
        </Card>
      ) : (
        <Button
          title={`Drill it: ${drill.name}`}
          onPress={() => router.navigate({ pathname: '/agon', params: { drill: drill.id } })}
        />
      )}
    </Screen>
  );
}
