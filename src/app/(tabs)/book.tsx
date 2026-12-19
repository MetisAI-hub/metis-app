// Metis Playbook: the method, the principles, the inner game and the lines
// Metis never crosses. Everything else in the app coaches from this.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/screen';
import { Body, Head, Label } from '@/components/ui';
import { MINDSET, NEVER, PRINCIPLES, STAGES } from '@/content/playbook';
import { stageScore, useStore } from '@/lib/store';
import { color, space } from '@/theme';

export default function Book() {
  const { state } = useStore();
  const [open, setOpen] = useState<string | null>(null);
  const toggle = (k: string) => setOpen((o) => (o === k ? null : k));

  return (
    <Screen>
      <Label>METIS PLAYBOOK</Label>
      <Head size="hero" style={{ marginTop: space.sm }}>
        The book<Head size="hero" style={{ color: color.blaze }}>.</Head>
      </Head>
      <Body style={{ marginTop: space.md }}>
        Seven stages, twenty-two principles, the inner game and the lines Metis never crosses. Every buyer and every
        verdict in Agon is judged against this.
      </Body>

      <Section>The method</Section>
      {STAGES.map((s, i) => {
        const v = stageScore(state, s.key);
        return (
          <Pressable
            key={s.key}
            accessibilityRole="button"
            onPress={() => router.push(`/stage/${s.key}`)}
            style={({ pressed }) => [st.row, pressed && { opacity: 0.7 }]}>
            <View style={{ flex: 1 }}>
              <Label>
                {i + 1} / {s.name}
              </Label>
              <Head size="md">{s.greek}</Head>
            </View>
            <Label>{v ?? '--'}</Label>
            <Label hot>›</Label>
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderTopWidth: 1,
    borderTopColor: color.line,
    paddingVertical: space.md,
  },
  fold: { borderTopWidth: 1, borderTopColor: color.line },
  foldHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52 },
  never: { flexDirection: 'row', gap: space.md, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: color.line },
});
