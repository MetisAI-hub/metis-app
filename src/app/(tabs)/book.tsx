// Metis Playbook: the method, the principles, the inner game and the lines
// Metis never crosses. Everything else in the app coaches from this.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { StatusRow } from '@/components/meter';

import { Screen } from '@/components/screen';
import { Body, Button, Head, Label } from '@/components/ui';
import { LESSONS } from '@/content/lessons';
import { MINDSET, NEVER, PRINCIPLES, STAGES } from '@/content/playbook';
import { stageScore, useStore } from '@/lib/store';
import { color, font, space } from '@/theme';

export default function Book() {
  const { state } = useStore();
  const [open, setOpen] = useState<string | null>(null);
  const toggle = (k: string) => setOpen((o) => (o === k ? null : k));

  return (
    <Screen>
      <StatusRow status="BOOK / 7 STAGES" dot={false} />
      <Head size="hero" style={{ marginTop: space.lg }}>
        Know the
      </Head>
      <Head size="hero" style={{ marginTop: -26, color: color.blaze }}>
        game.
      </Head>
      <Body style={{ marginTop: space.md }}>
        Seven stages, twenty-two principles, the inner game and the lines Metis never crosses. Every buyer and every
        verdict in Agon is judged against this.
      </Body>

      <Section>The lessons</Section>
      {(() => {
        const done = LESSONS.filter((l) => state.lessons?.[l.key]).length;
        const nextL = LESSONS.find((l) => !state.lessons?.[l.key]);
        return (
          <>
            <View style={st.lessonHead}>
              <Body dim style={{ flex: 1, fontSize: 15 }}>
                One short lesson per stage, then a drill to use it.
              </Body>
              <Label hot>{done} OF {LESSONS.length} DONE</Label>
            </View>
            <View style={st.lessonBar}>
              {LESSONS.map((l) => (
                <View key={l.key} style={[st.lessonSeg, state.lessons?.[l.key] ? { backgroundColor: color.blaze } : null]} />
              ))}
            </View>
            {LESSONS.map((l, i) => {
              const s = STAGES.find((x) => x.key === l.key)!;
              const fin = !!state.lessons?.[l.key];
              return (
                <Pressable
                  key={l.key}
                  accessibilityRole="button"
                  onPress={() => router.push(`/lesson/${l.key}`)}
                  style={({ pressed }) => [st.row, pressed && { opacity: 0.7 }]}>
                  <Text style={st.n}>{String(i + 1).padStart(2, '0')}</Text>
                  <View style={{ flex: 1 }}>
                    <Body strong>{l.title.join(' ')}</Body>
                    <Label style={{ marginTop: 4, fontSize: 10.5 }}>
                      {s.name.toUpperCase()} / {l.minutes} MIN
                    </Label>
                  </View>
                  {fin ? <Label style={{ color: color.ok }}>DONE</Label> : <Label hot>›</Label>}
                </Pressable>
              );
            })}
            {nextL ? (
              <Button
                title={`Next lesson: ${STAGES.find((x) => x.key === nextL.key)!.name}`}
                onPress={() => router.push(`/lesson/${nextL.key}`)}
              />
            ) : null}
          </>
        );
      })()}

      <Section>The method</Section>
      {STAGES.map((s, i) => {
        const v = stageScore(state, s.key);
        return (
          <Pressable
            key={s.key}
            accessibilityRole="button"
            onPress={() => router.push(`/stage/${s.key}`)}
            style={({ pressed }) => [st.row, pressed && { opacity: 0.7 }]}>
            <Text style={st.n}>{String(i + 1).padStart(2, '0')}</Text>
            <View style={{ flex: 1 }}>
              <Head size="md">{s.name}</Head>
              <Body dim style={{ fontSize: 13, lineHeight: 18, marginTop: 4 }} numberOfLines={1}>
                {s.goal}
              </Body>
            </View>
            <View style={{ width: 64, gap: 4, alignItems: 'flex-end' }}>
              <Label style={{ fontSize: 10.5, color: v == null ? color.dim : color.bone }}>{v ?? '--'}</Label>
              <View style={st.mini}>
                {Array.from({ length: 10 }, (_, j) => (
                  <View key={j} style={[st.miniTick, v != null && j < Math.round(v / 10) && { backgroundColor: v < 50 ? color.blaze : color.bone }]} />
                ))}
              </View>
            </View>
          </Pressable>
        );
      })}

      <Section>The principles</Section>
      {PRINCIPLES.map((p, i) => (
        <Fold key={i} id={`p${i}`} open={open} toggle={toggle} title={`${i + 1}  ${p.text.split('.')[0]}.`}>
          <Body>{p.text}</Body>
          <Label style={{ marginTop: space.xs }}>{p.source}</Label>
        </Fold>
      ))}

      <Section>The inner game</Section>
      {MINDSET.map((m, i) => (
        <Fold key={i} id={`m${i}`} open={open} toggle={toggle} title={m.name} right={m.evidence}>
          <Body>{m.how}</Body>
        </Fold>
      ))}

      <Section>Metis never</Section>
      {NEVER.map((n, i) => (
        <View key={i} style={st.never}>
          <Label hot>✕</Label>
          <Body style={{ flex: 1 }}>{n}</Body>
        </View>
      ))}

      <Pressable onPress={() => router.push('/tour')} accessibilityRole="button" style={{ marginTop: space.xxl }}>
        <Label hot>HOW METIS WORKS / REPLAY THE WALKTHROUGH ›</Label>
      </Pressable>

      <Label style={{ marginTop: space.xl, lineHeight: 18 }}>
        Metis coaches mindset, not mental health. If things feel hopeless, talk to a person: Lifeline 13 11 14 (Australia).
      </Label>
    </Screen>
  );
}

function Section({ children }: { children: string }) {
  return (
    <Head size="sm" style={{ marginTop: space.xxl, marginBottom: space.sm }}>
      {children}
    </Head>
  );
}

function Fold({
  id,
  open,
  toggle,
  title,
  right,
  children,
}: {
  id: string;
  open: string | null;
  toggle: (k: string) => void;
  title: string;
  right?: string;
  children: React.ReactNode;
}) {
  const on = open === id;
  return (
    <View style={st.fold}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: on }}
        onPress={() => toggle(id)}
        style={st.foldHead}>
        <Body strong style={{ flex: 1 }}>
          {title}
        </Body>
        {right ? <Label>{right}</Label> : null}
        <Label hot>{on ? '–' : '+'}</Label>
      </Pressable>
      {on ? <View style={{ paddingBottom: space.md }}>{children}</View> : null}
    </View>
  );
}

const st = StyleSheet.create({
  n: { fontFamily: font.mono, fontSize: 11, color: color.dim, width: 22 },
  mini: { flexDirection: 'row', gap: 2, height: 10, width: 64 },
  miniTick: { flex: 1, borderRadius: 1, backgroundColor: '#3A3835' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderTopWidth: 1,
    borderTopColor: color.line,
    paddingVertical: space.md,
  },
  lessonHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  lessonBar: { flexDirection: 'row', gap: 4, marginTop: space.sm, marginBottom: space.sm },
  lessonSeg: { flex: 1, height: 4, borderRadius: 2, backgroundColor: color.line },
  fold: { borderTopWidth: 1, borderTopColor: color.line },
  foldHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52 },
  never: { flexDirection: 'row', gap: space.md, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: color.line },
});
