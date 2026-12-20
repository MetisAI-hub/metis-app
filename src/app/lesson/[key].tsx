// A Playbook lesson, one page at a time: the idea, why it works, weak vs strong,
// the steps, a few real situations to check yourself on, then the cue and a
// drill straight into Agon. Finishing it marks the lesson done.
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Screen } from '@/components/screen';
import { Body, Button, Card, Head, Label } from '@/components/ui';
import { DRILLS } from '@/content/drills';
import { LESSONS, lessonByKey } from '@/content/lessons';
import { stageByKey } from '@/content/playbook';
import { track } from '@/lib/observe';
import { useStore } from '@/lib/store';
import { color, font, radius, space } from '@/theme';

export default function LessonScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const lesson = lessonByKey(key ?? '') ?? LESSONS[0];
  const stage = stageByKey(lesson.key);
  const drill = DRILLS.find((d) => d.id === lesson.drill) ?? DRILLS[0];
  const { update } = useStore();
  // Answers in a new order every time the lesson opens, so the right one is never in a set spot.
  const checks = useMemo(
    () =>
      lesson.checks.map((c) => ({
        ...c,
        options: c.options
          .map((o) => ({ o, r: Math.random() }))
          .sort((a, b) => a.r - b.r)
          .map((x) => x.o),
      })),
    [lesson],
  );
  const inset = useSafeAreaInsets();

  // Pages: idea, why, weak vs strong, steps, one per check, then the cue.
  const total = 4 + checks.length + 1;
  const [page, setPage] = useState(0);
  const [picked, setPicked] = useState<Record<number, number>>({});
  const checkIdx = page - 4;
  const onCheck = checkIdx >= 0 && checkIdx < checks.length;
  const last = page === total - 1;
  const canNext = !onCheck || picked[checkIdx] != null;
  const rights = checks.filter((c, i) => picked[i] != null && c.options[picked[i]].right).length;

  const finish = () => {
    track('lesson_done', { lesson: lesson.key, right: rights, of: checks.length });
    update((s) => ({ ...s, lessons: { ...(s.lessons ?? {}), [lesson.key]: Date.now() } }));
  };

  const next = () => {
    if (last) return;
    if (page + 1 === total - 1) finish();
    setPage(page + 1);
  };

  const footer = (
    <View style={[s.footer, { paddingBottom: Math.max(space.lg, inset.bottom + space.sm) }]}>
      {last ? (
        <>
          <Button
            title={`Drill it: ${drill.name}`}
            onPress={() => router.replace({ pathname: '/agon', params: { drill: drill.id } })}
          />
          <Button kind="ghost" title="Back to the Book" onPress={() => router.back()} />
        </>
      ) : (
        <Button title={onCheck && !canNext ? 'Pick an answer' : 'Next'} disabled={!canNext} onPress={next} />
      )}
    </View>
  );

  return (
    <Screen key={page} footer={footer}>
      <View style={s.top}>
        <Pressable
          onPress={() => (page > 0 ? setPage(page - 1) : router.back())}
          accessibilityRole="button"
          hitSlop={12}
        >
          <Label>‹ {page > 0 ? 'BACK' : 'BOOK'}</Label>
        </Pressable>
        <Label>
          {stage.name.toUpperCase()} / {page + 1} OF {total}
        </Label>
      </View>
      <View style={s.bar}>
        {Array.from({ length: total }, (_, i) => (
          <View key={i} style={[s.seg, i <= page && { backgroundColor: color.blaze }]} />
        ))}
      </View>

      {page === 0 ? (
        <>
          <Label hot style={{ marginTop: space.xl }}>
            THE IDEA / {lesson.minutes} MIN
          </Label>
          <View style={{ marginTop: space.sm }}>
            {lesson.title.map((t, i) => (
              <Head key={i} size="xl" style={i === lesson.title.length - 1 ? { color: color.blaze } : undefined}>
                {t}
              </Head>
            ))}
          </View>
          {lesson.idea.map((p, i) => (
            <Body key={i} big style={{ marginTop: space.lg }}>
              {p}
            </Body>
          ))}
        </>
      ) : null}

      {page === 1 ? (
        <>
          <Label hot style={{ marginTop: space.xl }}>
            WHY IT WORKS
          </Label>
          <Head size="lg" style={{ marginTop: space.sm }}>
            The research
          </Head>
          <Body big style={{ marginTop: space.lg }}>
            {lesson.why.text}
          </Body>
          <View style={s.pill}>
            <View style={s.dot} />
            <Label style={{ color: color.bone }}>{lesson.why.evidence.toUpperCase()}</Label>
          </View>
          <Label style={{ marginTop: space.lg }}>BUILT ON: {stage.source}</Label>
        </>
      ) : null}

      {page === 2 ? (
        <>
          <Label hot style={{ marginTop: space.xl }}>
            HEAR THE DIFFERENCE
          </Label>
          <Head size="lg" style={{ marginTop: space.sm }}>
            Weak vs strong
          </Head>
          <View style={[s.say, { borderColor: color.line }]}>
            <Label>WEAK</Label>
            <Body big dim style={{ marginTop: space.xs }}>
              {lesson.weak.line}
            </Body>
            <Body style={{ marginTop: space.sm, fontSize: 15 }}>{lesson.weak.problem}</Body>
          </View>
          <View style={[s.say, { borderColor: color.blaze, backgroundColor: color.blazeDeep }]}>
            <Label hot>STRONG</Label>
            <Body big strong style={{ marginTop: space.xs }}>
              {lesson.strong.line}
            </Body>
            <Body style={{ marginTop: space.sm, fontSize: 15 }}>{lesson.strong.works}</Body>
          </View>
        </>
      ) : null}

      {page === 3 ? (
        <>
          <Label hot style={{ marginTop: space.xl }}>
            THE MOVE, STEP BY STEP
          </Label>
          <Head size="lg" style={{ marginTop: space.sm }}>
            How to do it
          </Head>
          {lesson.steps.map((st, i) => (
            <View key={i} style={s.step}>
              <Text style={s.stepN}>{String(i + 1).padStart(2, '0')}</Text>
              <View style={{ flex: 1 }}>
                <Body strong big>
                  {st.name}
                </Body>
                <Body dim style={{ marginTop: 2 }}>
                  {st.how}
                </Body>
              </View>
            </View>
          ))}
        </>
      ) : null}

      {onCheck ? (
        <CheckPage
          n={checkIdx + 1}
          of={checks.length}
          check={checks[checkIdx]}
          picked={picked[checkIdx]}
          onPick={(o) => {
            if (picked[checkIdx] != null) return;
            const right = !!checks[checkIdx].options[o].right;
            (right
              ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
              : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
            ).catch(() => {});
            setPicked({ ...picked, [checkIdx]: o });
          }}
        />
      ) : null}

      {last ? (
        <>
          <Label hot style={{ marginTop: space.xl }}>
            LESSON DONE / {rights} OF {checks.length} RIGHT
          </Label>
          <View style={{ marginTop: space.sm }}>
            <Head size="xl">Now do it</Head>
            <Head size="xl" style={{ color: color.blaze }}>
              out loud.
            </Head>
          </View>
          <Body big style={{ marginTop: space.lg }}>
            Reading it is not the same as doing it. Take one cue into the ring and use it on a real buyer.
          </Body>
          <Card hot>
            <Label hot>YOUR CUE</Label>
            <Head size="md" style={{ marginTop: space.xs }}>
              {lesson.cue}
            </Head>
          </Card>
          <Body dim style={{ marginTop: space.md }}>
            {drill.pitch}
          </Body>
        </>
      ) : null}
    </Screen>
  );
}

function CheckPage({
  n,
  of,
  check,
  picked,
  onPick,
}: {
  n: number;
  of: number;
  check: (typeof LESSONS)[number]['checks'][number];
  picked: number | undefined;
  onPick: (o: number) => void;
}) {
  return (
    <>
      <Label hot style={{ marginTop: space.xl }}>
        YOUR CALL / {n} OF {of}
      </Label>
      <Head size="lg" style={{ marginTop: space.sm }}>
        What do you say?
      </Head>
      <Body big style={{ marginTop: space.md }}>
        {check.situation}
      </Body>
      {check.options.map((o, i) => {
        const shown = picked != null;
        const mine = picked === i;
        const good = !!o.right;
        return (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityState={{ selected: mine }}
            onPress={() => onPick(i)}
            style={({ pressed }) => [
              s.opt,
              shown && good && { borderColor: color.ok },
              shown && mine && !good && { borderColor: color.blaze },
              shown && !mine && !good && { opacity: 0.5 },
              pressed && !shown && { opacity: 0.75 },
            ]}
          >
            <Body strong={mine}>{o.text}</Body>
            {shown && (mine || good) ? (
              <>
                <Label style={{ marginTop: space.sm, color: good ? color.ok : color.blaze }}>
                  {good ? (mine ? 'RIGHT' : 'THE BETTER CALL') : 'NOT QUITE'}
                </Label>
                <Body dim style={{ marginTop: 2, fontSize: 15 }}>
                  {o.why}
                </Body>
              </>
            ) : null}
          </Pressable>
        );
      })}
    </>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bar: { flexDirection: 'row', gap: 4, marginTop: space.md },
  seg: { flex: 1, height: 4, borderRadius: 2, backgroundColor: color.line },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    alignSelf: 'flex-start',
    marginTop: space.lg,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.ok },
  say: { marginTop: space.lg, borderWidth: 1, borderRadius: radius.md, padding: space.lg },
  step: { flexDirection: 'row', gap: space.md, marginTop: space.lg },
  stepN: { fontFamily: font.mono, fontSize: 13, color: color.blaze, marginTop: 4, width: 24 },
  opt: { marginTop: space.md, borderWidth: 1, borderColor: color.line, borderRadius: radius.md, padding: space.lg, backgroundColor: color.panel },
  footer: { width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: space.lg, paddingBottom: space.lg, paddingTop: space.sm, gap: space.sm, backgroundColor: color.bg },
});
