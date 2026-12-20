// The walkthrough: every feature of v1, one page each, shown once after the
// corner questions and replayable from the Book and Edit corner.
import { router } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

import { MiniDial, Meter } from '@/components/meter';
import { Body, Button, Head, Label } from '@/components/ui';
import { Wave } from '@/components/wave';
import { useStore } from '@/lib/store';
import { color, font, radius, space } from '@/theme';

type Page = { label: string; head: [string, string]; body: string; points?: string[]; show?: ReactNode };

const Row = ({ k, v, hot }: { k: string; v: string; hot?: boolean }) => (
  <View style={s.row}>
    <Text style={s.rowK}>{k}</Text>
    <Text style={[s.rowV, hot && { color: color.blaze }]}>{v}</Text>
  </View>
);

const Panel = ({ children }: { children: ReactNode }) => <View style={s.panel}>{children}</View>;

// Built on first render, after the styles below exist.
const pages = (): Page[] => [
  {
    label: 'WELCOME',
    head: ['This is', 'your corner.'],
    body: 'Metis is a training camp for sales calls. You fight AI buyers built around what you sell, get scored like a fight, and fix the exact moment you lost them. Swipe through. It takes a minute.',
    points: ['Agon: practise real calls', 'Verdict: see what worked and what to say instead', 'The Book: the method every score is judged on'],
  },
  {
    label: 'HOME',
    head: ['Your morning', 'read.'],
    body: 'Home tells you where you stand and what to do today.',
    points: [
      'Form: your sharpness out of 100, the average of your stage scores.',
      'The orange meter is your target: your weakest stage right now.',
      'Next bout: the drill Metis picked for you, one tap to start.',
      "Today's work ticks off as you go. This week counts your streak.",
    ],
    show: (
      <Panel>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <MiniDial value={68} size={110} />
          <View style={{ flex: 1, gap: 10 }}>
            <Meter label="DIAGNOSE" value={41} target />
            <Meter label="OPEN" value={82} />
          </View>
        </View>
      </Panel>
    ),
  },
  {
    label: 'AGON / FIGHT CARD',
    head: ['Pick your', 'fight.'],
    body: 'Agon is the gym. Run a full call, or drill one moment until it is automatic.',
    points: [
      'The fight: ten drills, from the first ten seconds to price and "let me think about it".',
      'Intensity: Contender is friendly, Pro pushes back, Champion is ruthless.',
      "Rehearse tomorrow's call: type notes on a real buyer and fight them tonight.",
    ],
    show: (
      <View style={s.chips}>
        {['Full call', 'Discovery depth', 'Price and negotiation', 'Beat "do nothing"'].map((c, i) => (
          <View key={c} style={[s.chip, i === 1 && s.chipOn]}>
            <Text style={[s.chipText, i === 1 && { color: color.bg }]}>{c}</Text>
          </View>
        ))}
      </View>
    ),
  },
  {
    label: 'THE BUYER',
    head: ['Every buyer', 'hides things.'],
    body: 'Metis builds a new buyer for every round, fitted to what you sell and who you sell to. Each one is hiding four facts and a real concern. Good questions get them out. Pitching early does not.',
    show: (
      <Panel>
        <Row k="TARGET" v="Hidden" />
        <Row k="WALK-AWAY" v="Hidden" />
        <Row k="ALTERNATIVE" v="Hidden" />
        <Row k="DEADLINE" v="Hidden" />
        <Row k="REAL CONCERN" v="Find it" hot />
      </Panel>
    ),
  },
  {
    label: 'THE RING',
    head: ['It is a call.', 'Talk.'],
    body: 'The buyer picks up and speaks out loud, each with their own voice. You answer out loud. There is no countdown: the call ends when the buyer ends it, like a real one. Tap END ROUND to stop and get scored any time.',
    points: [
      'Hold the round mic while you talk, let go to send. Pressing it cuts the buyer off, like a real call. Or tap TYPE.',
      'From your corner: a hint from the method, changing each turn.',
      'BUYER VOICE turns the spoken buyer on or off.',
    ],
    show: (
      <View style={{ gap: space.md }}>
        <Text style={s.quote}>“Yeah, hi. I&apos;ve got five minutes.”</Text>
        <Wave active tint={color.bone} />
        <View style={{ alignItems: 'center' }}>
          <View style={s.mic}>
            <Svg width={28} height={28} viewBox="0 0 24 24" fill="none">
              <Rect x={9} y={3} width={6} height={11} rx={3} fill={color.bg} />
              <Path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" stroke={color.bg} strokeWidth={2} strokeLinecap="round" />
            </Svg>
          </View>
        </View>
      </View>
    ),
  },
  {
    label: 'THE VERDICT',
    head: ['The judges', 'score it.'],
    body: 'After every round you get a verdict built from the Metis method.',
    points: [
      'Round score and a meter for each stage the drill tests.',
      'Your best line, quoted back, and why it worked.',
      'Fixes: the line that cost you, and what to SAY INSTEAD.',
      'What they were hiding: each fact marked found or missed.',
      'Trust check: whether you crossed a line, like inventing a fact.',
    ],
    show: (
      <Panel>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <MiniDial value={74} label="ROUND" size={110} />
          <View style={{ flex: 1, gap: 10 }}>
            <Meter label="OPEN" value={91} />
            <Meter label="DIAGNOSE" value={46} target />
          </View>
        </View>
      </Panel>
    ),
  },
  {
    label: 'THE RE-DO',
    head: ['Re-do the', 'moment.'],
    body: 'The verdict shows the exact line where you lost the buyer. Say it again, better. Metis judges the second attempt as Landed, Closer or Missed, and shows the line it would use.',
    points: ['Re-dos build your Examine score: honest review is a stage of the method too.'],
    show: (
      <Panel>
        <Label hot>RE-DO THE MOMENT YOU LOST THEM</Label>
        <View style={s.rule}>
          <Body big>&quot;We&apos;re happy with who we&apos;ve got.&quot;</Body>
        </View>
        <Head size="md" style={{ color: color.ok }}>
          Landed
        </Head>
      </Panel>
    ),
  },
  {
    label: 'FORM AND PLAN',
    head: ['Form moves.', 'So do you.'],
    body: 'Every round updates your stage scores. Recent rounds count more, and one bad round does not wreck you. Metis then does two things for you.',
    points: [
      'Sets your next drill, aimed at your weakest stage.',
      'Writes an if-then plan for the week, like "If they say it\'s too expensive, then I ask: compared to what?"',
    ],
  },
  {
    label: 'THE BOOK',
    head: ['Know the', 'game.'],
    body: 'The Book is the method every buyer and verdict is judged on.',
    points: [
      'Seven stages: Prepare, Open, Diagnose, Reframe, Prove, Agree, Examine. Each has the goal, the moves, what Metis flags and a line to use.',
      'Twenty-two principles, the inner game, and the lines Metis never crosses.',
      'Tap any stage, then "drill it" to fight that stage in the Agon.',
    ],
  },
  {
    label: 'READY',
    head: ['Ring the', 'bell.'],
    body: 'Your first round sets your form. Every round after makes it sharper. You can replay this walkthrough any time from the bottom of the Book.',
  },
];

export default function Tour() {
  const PAGES = useMemo(pages, []);
  const { width } = useWindowDimensions();
  const { update } = useStore();
  const [i, setI] = useState(0);
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  const last = i === PAGES.length - 1;

  const done = () => {
    update((st) => ({ ...st, toured: true }));
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  const go = (n: number) => {
    pager.current?.scrollTo({ x: n * width, animated: true });
    setI(n);
  };

  return (
    <SafeAreaView style={s.page} edges={['top', 'bottom']}>
      <View style={s.top}>
        <Text style={[s.mono, { color: color.bone, fontFamily: font.monoBold }]}>METIS</Text>
        <Pressable onPress={done} hitSlop={12} accessibilityRole="button">
          <Text style={s.mono}>{last ? '' : 'SKIP'}</Text>
        </Pressable>
      </View>

      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / width))}
        style={{ flex: 1 }}>
        {PAGES.map((p, n) => (
          <ScrollView key={p.label} style={{ width }} contentContainerStyle={s.col}>
            <Label>
              {String(n + 1).padStart(2, '0')} OF {PAGES.length} / {p.label}
            </Label>
            <Head size="xl" style={{ marginTop: space.md }}>
              {p.head[0]}
            </Head>
            <Head size="xl" style={{ marginTop: -14, color: color.blaze }}>
              {p.head[1]}
            </Head>
            <Body big style={{ marginTop: space.md }}>
              {p.body}
            </Body>
            {p.show ? <View style={{ marginTop: space.lg }}>{p.show}</View> : null}
            {p.points ? (
              <View style={{ marginTop: space.lg, gap: space.sm }}>
                {p.points.map((pt, k) => (
                  <View key={k} style={{ flexDirection: 'row', gap: space.md }}>
                    <Text style={s.n}>{String(k + 1).padStart(2, '0')}</Text>
                    <Body style={{ flex: 1 }}>{pt}</Body>
                  </View>
                ))}
              </View>
            ) : null}
          </ScrollView>
        ))}
      </ScrollView>

      <View style={s.foot}>
        <View style={s.dots}>
          {PAGES.map((p, n) => (
            <View key={p.label} style={[s.dot, n === i && s.dotOn, n < i && { backgroundColor: color.bone }]} />
          ))}
        </View>
        <Button title={last ? "Let's go" : 'Next'} onPress={() => (last ? done() : go(i + 1))} />
        {i > 0 ? <Button kind="ghost" title="Back" onPress={() => go(i - 1)} /> : null}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 40, paddingHorizontal: space.lg },
  mono: { fontFamily: font.mono, fontSize: 11, letterSpacing: 2, color: color.dim },
  col: { width: '100%', maxWidth: 520, alignSelf: 'center', padding: space.lg, paddingBottom: space.xl },
  n: { fontFamily: font.mono, fontSize: 11, color: color.blaze, width: 22, marginTop: 5 },
  panel: { backgroundColor: color.panel, borderWidth: 1, borderColor: color.line, borderRadius: radius.md, padding: space.lg, gap: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: color.line },
  rowK: { fontFamily: font.mono, fontSize: 11, letterSpacing: 2, color: color.dim },
  rowV: { fontFamily: font.bodySemi, fontSize: 14, color: color.bone },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexBasis: '47%', flexGrow: 1, minHeight: 46, justifyContent: 'center', paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: color.line, backgroundColor: color.panel },
  chipOn: { backgroundColor: color.bone, borderColor: color.bone },
  chipText: { fontFamily: font.monoBold, fontSize: 11, letterSpacing: 1, color: color.bone, textTransform: 'uppercase' },
  quote: { fontFamily: font.head, fontSize: 30, color: color.bone, textTransform: 'uppercase' },
  mic: { width: 76, height: 76, borderRadius: 38, backgroundColor: color.blaze, alignItems: 'center', justifyContent: 'center', borderWidth: 7, borderColor: 'rgba(255,106,0,0.18)' },
  rule: { borderLeftWidth: 3, borderLeftColor: color.blaze, paddingLeft: space.md, marginVertical: space.sm },
  foot: { paddingHorizontal: space.lg, paddingBottom: space.sm, width: '100%', maxWidth: 520, alignSelf: 'center' },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center', marginTop: space.sm },
  dot: { width: 18, height: 4, borderRadius: 2, backgroundColor: color.line },
  dotOn: { backgroundColor: color.blaze, width: 28 },
});
