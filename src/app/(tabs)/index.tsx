// Home: the corner man's morning read. Where your form is, who you fight next,
// today's work, the week so far and one idea from the Book.
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MiniDial, Meter, StatusRow } from '@/components/meter';
import { Screen } from '@/components/screen';
import { Body, Button, Head, Label } from '@/components/ui';
import { drillById, FOES } from '@/content/drills';
import { PRINCIPLES, STAGES, stageByKey } from '@/content/playbook';
import { CAMP_ROUNDS, campStatus } from '@/lib/camp';
import { useBoard } from '@/lib/ladder';
import { formNow, RANKS, titleStatus } from '@/lib/rank';
import { stageScore, todaysDrill, useStore, weakest, type AppState } from '@/lib/store';
import { color, font, radius, space } from '@/theme';

const DAY = 864e5;
const startOfDay = (t: number) => new Date(new Date(t).toDateString()).getTime();

/** Headline and the line under it, from how the last round went. */
function story(state: AppState, form: number | null): { lines: string[]; sub: string } {
  const last = state.history[0];
  const w = weakest(state);
  const today = todaysDrill(state);
  if (!last)
    return {
      lines: ['Day one.', 'Get in', 'the ring.'],
      sub: `Your first round builds your form. ${today.why}`,
    };
  const where = w ? stageByKey(w.key).name.toLowerCase() : 'the close';
  if (last.score < 60)
    return {
      lines: ['You lost', 'one.', 'Good.'],
      sub: `It went at ${where}. ${today.drill.name} next and you walk in sharper.`,
    };
  if (last.score < 80)
    return { lines: ['Sharp.', 'Not', 'done.'], sub: `${last.score} last time. ${where[0].toUpperCase() + where.slice(1)} is still the gap.` };
  return {
    lines: ['That one', 'was', 'yours.'],
    sub: form != null && form < 75 ? `Now do it again. Form is ${form}, not finished.` : 'Now do it again. Champions repeat.',
  };
}

export default function Home() {
  const { state } = useStore();
  const fn = formNow(state);
  const form = fn.value;
  const ts = titleStatus(state);
  const rank = RANKS[ts.rank];
  const cs = campStatus(state);
  const { board } = useBoard('week', ts.rank);
  const w = weakest(state);
  const today = todaysDrill(state);
  const { lines, sub } = story(state, form);
  const now = Date.now();
  const t0 = startOfDay(now);
  const first = state.history.at(-1)?.at;
  const dayN = first ? Math.floor((t0 - startOfDay(first)) / DAY) + 1 : 1;

  // Three meters: the target stage, then the strongest scored stages (or the method's start on day one).
  const scored = STAGES.slice(0, 6)
    .map((st) => ({ st, v: stageScore(state, st.key) }))
    .filter((x) => x.v != null) as { st: (typeof STAGES)[number]; v: number }[];
  const meters = scored.length
    ? [
        ...(w ? [{ st: stageByKey(w.key), v: w.v as number | null, target: true }] : []),
        ...scored
          .filter((x) => x.st.key !== w?.key)
          .sort((a, b) => b.v - a.v)
          .slice(0, 2)
          .map((x) => ({ ...x, v: x.v as number | null, target: false })),
      ]
    : ['open', 'diag', 'agree'].map((k) => ({ st: stageByKey(k as never), v: null as number | null, target: false }));

  const roundToday = state.history.some((h) => h.at >= t0);
  const redoToday = state.redos.some((t) => t >= t0);
  const lessonStage = stageByKey(w?.key ?? state.profile?.lose ?? 'diag');
  const work = [
    { title: `${today.drill.name}, one round`, meta: 'AGON', done: roundToday, go: () => router.push({ pathname: '/agon', params: { drill: today.drill.id } }) },
    { title: 'Re-do the moment you lost them', meta: 'AGON / VERDICT', done: redoToday, go: () => router.push('/agon') },
    { title: `Lesson: ${lessonStage.name}`, meta: 'BOOK', done: (state.lessons?.[lessonStage.key] ?? 0) >= t0, go: () => router.push(`/lesson/${lessonStage.key}`) },
  ];

  // The week: Monday to Sunday, filled where a round was fought.
  const dow = (new Date(now).getDay() + 6) % 7;
  const monday = t0 - dow * DAY;
  const week = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => {
    const a = monday + i * DAY;
    return { d, fought: state.history.some((h) => h.at >= a && h.at < a + DAY), today: i === dow, future: i > dow };
  });
  let streak = 0;
  for (let a = roundToday ? t0 : t0 - DAY; state.history.some((h) => h.at >= a && h.at < a + DAY); a -= DAY) streak++;
  const roundsWeek = state.history.filter((h) => h.at >= monday).length;
  const redosWeek = state.redos.filter((t) => t >= monday).length;

  const p = PRINCIPLES[Math.floor(now / DAY) % PRINCIPLES.length];
  const cut = p.text.indexOf('. ');
  const [pA, pB] = cut > 0 ? [p.text.slice(0, cut + 1), p.text.slice(cut + 2)] : [p.text, ''];
  const last = state.history[0];

  return (
    <Screen>
      <StatusRow
        status={`${roundToday ? 'FOUGHT' : 'READY'} / DAY ${dayN}`}
        right={
          <Pressable onPress={() => router.push('/onboarding')} accessibilityRole="button" accessibilityLabel="Edit your corner" style={s.avatar}>
            <Text style={s.avatarText}>{(state.profile?.sell?.[0] ?? 'M').toUpperCase()}</Text>
          </Pressable>
        }
      />

      <View style={{ marginTop: space.lg }}>
        {lines.map((line, i) => (
          <Head key={line + i} size="hero" style={[i > 0 && { marginTop: -26 }, i === lines.length - 1 && { color: color.blaze }]}>
            {line}
          </Head>
        ))}
      </View>
      <Body dim style={{ marginTop: space.md }}>
        {sub}
      </Body>

      <View style={[s.card, s.formCard]}>
        <MiniDial value={form} />
        <View style={{ flex: 1, gap: 12 }}>
          {meters.map((m) => (
            <Meter key={m.st.key} label={m.st.name.toUpperCase()} value={m.v} target={m.target} />
          ))}
        </View>
      </View>

      {fn.slip > 0 ? (
        <Body style={{ color: color.blaze, marginTop: space.sm, fontSize: 14 }}>
          {`Form down ${fn.slip} after ${fn.daysOff} days off. One round stops the slide.`}
        </Body>
      ) : null}

      <Pressable onPress={() => router.push('/ranks')} accessibilityRole="button" style={({ pressed }) => [s.card, s.rankCard, pressed && { opacity: 0.8 }]}>
        <View style={s.rankTop}>
          <Label>RANK</Label>
          <Label style={{ color: color.bone }}>{`${ts.rank + 1} OF ${RANKS.length} ›`}</Label>
        </View>
        <Text style={s.rankName}>{rank.name}</Text>
        {ts.top ? (
          <Body dim>Top rank. Keep your Form up to defend it.</Body>
        ) : (
          <>
            <Body dim>{`Next: ${RANKS[ts.next].name}. Win a title fight to get it.`}</Body>
            <View style={{ gap: 10, marginTop: space.md }}>
              <Meter label="ROUNDS" readout={`${Math.min(ts.rounds, ts.req.rounds)} / ${ts.req.rounds}`} value={Math.min(100, Math.round((ts.rounds / ts.req.rounds) * 100))} />
              <Meter label="FORM" readout={`${ts.form} / ${ts.req.form}`} value={Math.min(100, Math.round((ts.form / ts.req.form) * 100))} target={ts.form < ts.req.form} />
            </View>
          </>
        )}
      </Pressable>
      {!ts.top && ts.ready ? (
        <Button title={`Fight for ${RANKS[ts.next].name}`} onPress={() => router.push({ pathname: '/agon', params: { title: '1' } })} />
      ) : null}
      {!ts.top && ts.waitUntil ? (
        <Body dim style={{ marginTop: space.sm, fontSize: 14 }}>
          {`Title fight lost. The belt is back on offer in ${Math.max(1, Math.ceil((ts.waitUntil - now) / 3600e3))} hours.`}
        </Body>
      ) : null}

      <Pressable onPress={() => router.push('/camp')} accessibilityRole="button" style={({ pressed }) => [s.card, s.rankCard, pressed && { opacity: 0.8 }]}>
        <View style={s.rankTop}>
          <Label>THIS MONTH&apos;S CAMP</Label>
          <Label style={{ color: color.bone }}>{`${cs.camp.daysLeft} ${cs.camp.daysLeft === 1 ? 'DAY' : 'DAYS'} LEFT ›`}</Label>
        </View>
        <Text style={s.cardName}>{cs.camp.theme.name}</Text>
        {cs.won ? (
          <Body style={{ color: color.blaze }}>Camp won. It is on your record.</Body>
        ) : cs.ready ? (
          <Body style={{ color: color.blaze }}>The camp fight is open.</Body>
        ) : (
          <View style={{ marginTop: space.sm }}>
            <Meter label="CAMP ROUNDS" readout={`${Math.min(cs.rounds, CAMP_ROUNDS)} / ${CAMP_ROUNDS}`} value={Math.min(100, Math.round((cs.rounds / CAMP_ROUNDS) * 100))} />
          </View>
        )}
      </Pressable>

      <Pressable onPress={() => router.push('/ladder')} accessibilityRole="button" style={({ pressed }) => [s.card, s.rankCard, s.ladderCard, pressed && { opacity: 0.8 }]}>
        <View style={{ flex: 1 }}>
          <Label>THE LADDER / THIS WEEK</Label>
          <Body style={{ marginTop: space.xs }}>
            {!board
              ? 'See where you stand.'
              : !board.me.handle
                ? board.me.points > 0
                  ? `${board.me.points} points waiting. Join to get on the board.`
                  : 'Join the ladder and see where you stand.'
                : board.me.pos
                  ? `${board.me.points} points. ${board.total} ${board.total === 1 ? 'rep' : 'reps'} on the board.`
                  : 'No points yet this week. One round puts you on the board.'}
          </Body>
        </View>
        {board?.me.handle && board.me.pos ? <Text style={s.ladderPos}>{`#${board.me.pos}`}</Text> : <Label style={{ color: color.bone }}>›</Label>}
      </Pressable>

      <Label style={{ marginTop: space.xl }}>NEXT BOUT / {today.drill.name.toUpperCase()}</Label>
      <Text style={s.vs}>
        You <Text style={{ color: color.blaze }}>vs</Text> {FOES[today.drill.id]}
      </Text>
      <Body dim style={{ marginTop: space.xs }}>
        {today.why}
      </Body>
      <Button title="Step into the Agon" onPress={() => router.push({ pathname: '/agon', params: { drill: today.drill.id } })} />

      <Label style={{ marginTop: space.xxl }}>TODAY&apos;S WORK</Label>
      <View style={{ marginTop: space.sm }}>
        {work.map((it, i) => (
          <Pressable key={it.title} onPress={it.go} accessibilityRole="button" style={({ pressed }) => [s.work, pressed && { opacity: 0.7 }]}>
            <Text style={s.workN}>{String(i + 1).padStart(2, '0')}</Text>
            <View style={{ flex: 1 }}>
              <Body style={it.done ? { textDecorationLine: 'line-through', color: color.dim } : undefined}>{it.title}</Body>
              <Label style={{ fontSize: 10.5, marginTop: 2 }}>{it.meta}</Label>
            </View>
            <View style={[s.check, it.done && { backgroundColor: color.bone, borderColor: color.bone }]} />
          </Pressable>
        ))}
      </View>

      <Label style={{ marginTop: space.xxl }}>THIS WEEK</Label>
      <View style={s.stats}>
        {[
          [streak, 'DAY STREAK'],
          [roundsWeek, 'ROUNDS FOUGHT'],
          [redosWeek, 'RE-DOS'],
        ].map(([n, l]) => (
          <View key={l} style={{ flex: 1 }}>
            <Head size="lg" style={{ marginVertical: -6 }}>
              {String(n)}
            </Head>
            <Label style={{ fontSize: 10.5, marginTop: 4 }}>{l}</Label>
          </View>
        ))}
      </View>
      <View style={s.week}>
        {week.map((d, i) => (
          <View
            key={i}
            style={[
              s.day,
              d.fought && { backgroundColor: color.bone, borderColor: color.bone },
              d.today && d.fought && { backgroundColor: color.blaze, borderColor: color.blaze },
              d.today && !d.fought && { borderColor: color.blaze },
            ]}>
            <Text style={[s.dayText, (d.fought || d.today) && { color: d.fought ? color.bg : color.blaze }, d.future && { color: color.tick }]}>{d.d}</Text>
          </View>
        ))}
      </View>

      {last ? (
        <>
          <Label style={{ marginTop: space.xxl }}>
            LAST ROUND / {new Date(last.at).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' }).toUpperCase()}
          </Label>
          <View style={[s.card, s.last]}>
            <Text style={s.lastScore}>{last.score}</Text>
            <View style={{ flex: 1 }}>
              <Head size="sm">{last.headline || drillById(last.drill)?.name}</Head>
              <Label style={{ marginTop: 4 }}>{drillById(last.drill)?.name}</Label>
            </View>
          </View>
        </>
      ) : null}

      {state.plan ? (
        <>
          <Label style={{ marginTop: space.xxl }}>THIS WEEK&apos;S IF-THEN PLAN</Label>
          <View style={s.plan}>
            <Body big>{state.plan}</Body>
          </View>
        </>
      ) : null}

      <Label style={{ marginTop: space.xxl }}>FROM THE BOOK / PRINCIPLE {PRINCIPLES.indexOf(p) + 1}</Label>
      <Pressable onPress={() => router.push('/book')} accessibilityRole="link" style={{ marginTop: space.sm }}>
        <Text style={s.principle}>
          {pA} {pB ? <Text style={{ color: color.blaze }}>{pB}</Text> : null}
        </Text>
      </Pressable>
      <Label style={{ marginTop: space.sm }}>{p.source}</Label>
      <View style={{ height: space.xl }} />
    </Screen>
  );
}

const s = StyleSheet.create({
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.panel,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  avatarText: { fontFamily: font.monoBold, fontSize: 11, color: color.bone },
  card: { backgroundColor: color.panel, borderWidth: 1, borderColor: color.line, borderRadius: radius.md, padding: space.lg },
  rankCard: { marginTop: space.lg },
  rankTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardName: { fontFamily: font.head, fontSize: 34, color: color.bone, textTransform: 'uppercase', marginTop: space.xs },
  ladderCard: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  ladderPos: { fontFamily: font.head, fontSize: 44, color: color.blaze },
  rankName: { fontFamily: font.head, fontSize: 44, color: color.blaze, textTransform: 'uppercase', marginTop: space.xs },
  formCard: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginTop: space.xl },
  vs: { fontFamily: font.head, fontSize: 34, color: color.bone, textTransform: 'uppercase', marginTop: space.xs },
  work: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderTopWidth: 1, borderTopColor: color.line },
  workN: { fontFamily: font.mono, fontSize: 11, color: color.dim, width: 20 },
  check: { width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: color.dim },
  stats: { flexDirection: 'row', gap: space.md, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingVertical: space.lg, marginTop: space.sm },
  week: { flexDirection: 'row', gap: 6, marginTop: space.md },
  day: { flex: 1, height: 40, borderRadius: radius.md, borderWidth: 1, borderColor: color.line, backgroundColor: color.panel, alignItems: 'center', justifyContent: 'center' },
  dayText: { fontFamily: font.monoBold, fontSize: 12, color: color.dim },
  last: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginTop: space.sm },
  lastScore: { fontFamily: font.monoBold, fontSize: 40, letterSpacing: -2, color: color.bone },
  plan: { borderLeftWidth: 3, borderLeftColor: color.blaze, paddingLeft: space.md, marginTop: space.sm },
  principle: { fontFamily: font.head, fontSize: 32, color: color.bone, textTransform: 'uppercase' },
});
