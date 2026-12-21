// The verdict: overall score, per-stage meters, one strength, the fixes, the
// trust check, what the buyer was hiding, a re-do of the moment you lost them,
// the week's if-then plan and the next drill.
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { Field } from '@/components/field';
import { MiniDial, Meter, StatusRow } from '@/components/meter';
import { Screen } from '@/components/screen';
import { Body, Button, Card, Head, Label, Quote, Tag } from '@/components/ui';
import { DIFFICULTIES, drillById, type DrillId } from '@/content/drills';
import { stageByKey, type StageKey } from '@/content/playbook';
import { errorText, judgeRedo, scoreRound } from '@/lib/coach';
import { useRound } from '@/lib/round';
import { OPPONENT_BAR, opponentById } from '@/content/opponents';
import { CAMP_BAR, campAfterRound, campByKey } from '@/lib/camp';
import { ladderChanged } from '@/lib/ladder';
import { RANKS, TITLE } from '@/lib/rank';
import { track } from '@/lib/observe';
import { allowReminders, suggestTime, timeName } from '@/lib/reminders';
import { blend, useStore } from '@/lib/store';
import type { RedoResult, Verdict } from '@/lib/types';
import { color, font, space } from '@/theme';

const clamp = (n: unknown) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));

const HIDDEN: [string, 'target' | 'walk_away' | 'alternative' | 'deadline' | 'real_concern'][] = [
  ['Target', 'target'],
  ['Walk-away', 'walk_away'],
  ['Alternative', 'alternative'],
  ['Deadline', 'deadline'],
  ['Real concern', 'real_concern'],
];

export default function VerdictScreen() {
  const { round, setRound } = useRound();
  const { state, update } = useStore();
  const [err, setErr] = useState('');
  const [attempt, setAttempt] = useState('');
  const [redo, setRedo] = useState<RedoResult | null>(null);
  const [judging, setJudging] = useState(false);
  const asked = useRef(false);
  const v = round?.verdict;
  const foe = opponentById(round?.opponent);

  const score = async () => {
    if (!round) return;
    setErr('');
    try {
      const res: Verdict = await scoreRound(state.profile!, round.drill, round.difficulty, round.buyer, round.log);
      setRound((r) => (r ? { ...r, verdict: res } : r));
      const next = drillById(res.next_drill)?.id ?? round.drill.id;
      track('round_finished', { drill: round.drill.id, score: clamp(res.score), minutes: Math.round((Date.now() - round.startedAt) / 6e4) });
      if (round.camp) track('camp_fight', { camp: round.camp, score: clamp(res.score), won: clamp(res.score) >= CAMP_BAR });
      const op = opponentById(round.opponent);
      if (op && clamp(res.score) >= OPPONENT_BAR && (state.beaten?.[op.id]?.best ?? 0) < OPPONENT_BAR)
        track('opponent_beaten', { opponent: op.id, score: clamp(res.score) });
      if (res.ladder) ladderChanged();
      if (round.title != null) track('title_fight', { rank: round.title, score: clamp(res.score), won: clamp(res.score) >= TITLE[round.title - 1].bar });
      update((s) => {
        const scores = { ...s.scores };
        for (const k of round.drill.stages) {
          const hit = res.stages.find((x) => x.key === k);
          if (hit) scores[k] = blend(scores[k], clamp(hit.score));
        }
        // A title fight: win it and the rank goes up for good.
        const t = round.title;
        const won = t != null && clamp(res.score) >= TITLE[t - 1].bar;
        return {
          ...s,
          scores,
          rounds: Math.max(s.rounds ?? 0, s.history.length) + 1,
          ...(t != null
            ? { rank: won ? Math.max(s.rank ?? 0, t) : s.rank, lastTitle: { at: Date.now(), rank: t, score: clamp(res.score), won } }
            : {}),
          camps: campAfterRound(s, round.drill.id, clamp(res.score), round.camp),
          ...(op
            ? { beaten: { ...s.beaten, [op.id]: { best: Math.max(s.beaten?.[op.id]?.best ?? 0, clamp(res.score)), at: Date.now() } } }
            : {}),
          plan: res.plan || s.plan,
          next: { id: next as DrillId, why: res.next_why || 'Set by your last round.' },
          history: [
            { at: Date.now(), drill: round.drill.id, score: clamp(res.score), headline: res.headline },
            ...s.history,
          ].slice(0, 50),
        };
      });
    } catch (e) {
      setErr(errorText(e));
    }
  };

  useEffect(() => {
    if (round && !round.verdict && !asked.current) {
      asked.current = true;
      score();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round]);

  if (!round) {
    return (
      <Screen>
        <Head size="md">No round to score.</Head>
        <Button title="Back home" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  const throwIt = async () => {
    if (!attempt.trim() || !v) return;
    setJudging(true);
    try {
      const r = await judgeRedo(state.profile!, round.buyer, v.redo.buyer_line, attempt.trim());
      setRedo(r);
      if (r.ladder) ladderChanged();
      update((s) => ({ ...s, redos: [...s.redos, Date.now()].slice(-60) }));
    } catch (e) {
      setRedo({ verdict: 'Missed', why: errorText(e), model: '' });
    } finally {
      setJudging(false);
    }
  };

  const meta = `${round.drill.name} · ${round.buyer.name} · ${DIFFICULTIES[round.difficulty - 1].name}`;

  if (!v) {
    return (
      <Screen>
        <Label>{meta}</Label>
        <Head size="xl" style={{ marginTop: space.md }}>
          {err ? 'Scoring failed.' : 'Judges are scoring…'}
        </Head>
        {err ? (
          <>
            <Body dim>{err}</Body>
            <Button title="Score it again" onPress={score} />
          </>
        ) : null}
      </Screen>
    );
  }

  const nextDrill = drillById(v.next_drill) ?? round.drill;
  // Headline in short stacked lines, the last word in orange.
  const lines: string[] = [];
  for (const w of v.headline.replace(/[.!]+$/, '').concat('.').split(' ')) {
    const cur = lines.at(-1);
    if (cur && (cur + ' ' + w).length <= 13) lines[lines.length - 1] = cur + ' ' + w;
    else lines.push(w);
  }

  return (
    <Screen>
      <StatusRow status="AGON / RESULT" dot={false} />
      <View style={{ marginTop: space.lg }}>
        {lines.map((l, i) => (
          <Head key={l + i} size="xl" style={i > 0 ? { marginTop: -14 } : undefined}>
            {i === lines.length - 1 ? (
              <>
                {l.split(' ').slice(0, -1).join(' ')}
                {l.includes(' ') ? ' ' : ''}
                <Head size="xl" style={{ color: color.blaze }}>
                  {l.split(' ').at(-1)}
                </Head>
              </>
            ) : (
              l
            )}
          </Head>
        ))}
      </View>
      <Label style={{ marginTop: space.md }}>{meta.toUpperCase()}</Label>

      <View style={s.scoreCard}>
        <MiniDial value={clamp(v.score)} label="ROUND" />
        <View style={{ flex: 1, gap: 12 }}>
          {round.drill.stages.map((k: StageKey) => {
            const n = clamp(v.stages.find((x) => x.key === k)?.score);
            return <Meter key={k} label={stageByKey(k).name.toUpperCase()} value={n} target={n < 50} />;
          })}
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm }}>
        <Tag>{`${v.process} · ${v.outcome}`.toUpperCase()}</Tag>
        {v.ladder ? <Tag>{`+${v.ladder} LADDER POINTS`}</Tag> : null}
      </View>

      {round.camp ? (
        clamp(v.score) >= CAMP_BAR ? (
          <View style={[s.title, { borderColor: color.blaze }]}>
            <Label hot>CAMP FIGHT / WON</Label>
            <Head size="md" style={{ marginTop: space.sm }}>
              Camp won
            </Head>
            <Head size="xl" style={{ color: color.blaze, marginTop: -6 }}>
              {campByKey(round.camp)?.theme.name ?? 'The camp'}
            </Head>
            <Body dim style={{ marginTop: space.xs }}>
              It goes on your record for good. A new camp opens on the 1st.
            </Body>
          </View>
        ) : (
          <View style={s.title}>
            <Label>CAMP FIGHT / NOT THIS TIME</Label>
            <Body big strong style={{ marginTop: space.sm }}>
              {`The camp needs ${CAMP_BAR}. You scored ${clamp(v.score)}.`}
            </Body>
            <Body dim style={{ marginTop: space.xs }}>
              Work the fixes below. You can fight for it again tomorrow, until the month ends.
            </Body>
          </View>
        )
      ) : null}

      {foe ? (
        clamp(v.score) >= OPPONENT_BAR ? (
          <View style={[s.title, { borderColor: color.blaze }]}>
            <Label hot>OPPONENT / BEATEN</Label>
            <Head size="md" style={{ marginTop: space.sm }}>
              You beat
            </Head>
            <Head size="xl" style={{ color: color.blaze, marginTop: -6 }}>
              {foe.name}
            </Head>
            <Body dim style={{ marginTop: space.xs }}>
              {`Marked as beaten on your fight card. Best against them: ${Math.max(state.beaten?.[foe.id]?.best ?? 0, clamp(v.score))}.`}
            </Body>
          </View>
        ) : (
          <View style={s.title}>
            <Label>{`OPPONENT / ${foe.name.toUpperCase()}`}</Label>
            <Body big strong style={{ marginTop: space.sm }}>
              {`${OPPONENT_BAR} beats ${foe.name}. You scored ${clamp(v.score)}.`}
            </Body>
            <Body dim style={{ marginTop: space.xs }}>
              {foe.hint}
            </Body>
          </View>
        )
      ) : null}

      {round.title != null ? (
        clamp(v.score) >= TITLE[round.title - 1].bar ? (
          <View style={[s.title, { borderColor: color.blaze }]}>
            <Label hot>TITLE FIGHT / WON</Label>
            <Head size="md" style={{ marginTop: space.sm }}>
              New rank
            </Head>
            <Head size="hero" style={{ color: color.blaze, marginTop: -18 }}>
              {RANKS[round.title].name}
            </Head>
            <Body dim style={{ marginTop: space.xs }}>
              {RANKS[round.title].line} Nobody takes it off you.
            </Body>
          </View>
        ) : (
          <View style={s.title}>
            <Label>TITLE FIGHT / NOT THIS TIME</Label>
            <Body big strong style={{ marginTop: space.sm }}>
              {`${RANKS[round.title].name} needs ${TITLE[round.title - 1].bar}. You scored ${clamp(v.score)}.`}
            </Body>
            <Body dim style={{ marginTop: space.xs }}>
              Work the fixes below. The belt is there again tomorrow.
            </Body>
          </View>
        )
      ) : null}

      <Label style={{ marginTop: space.xl }}>YOUR BEST LINE</Label>
      <Text style={[s.best, { fontSize: v.strength.quote.length < 60 ? 30 : v.strength.quote.length < 120 ? 24 : 19 }]}>
        “{v.strength.quote}”
      </Text>
      <Body dim style={{ marginTop: space.sm }}>
        {v.strength.why}
      </Body>

      {v.fixes.map((f, i) => (
        <Card key={i}>
          <Label>
            FIX {i + 1}
            {f.principle ? ` / ${f.principle}` : ''}
          </Label>
          <Quote>{f.quote}</Quote>
          <Body>{f.why}</Body>
          <Label hot style={{ marginTop: space.md }}>
            SAY INSTEAD
          </Label>
          <Body big strong>
            {f.better}
          </Body>
        </Card>
      ))}

      <Card>
        <Label>TRUST CHECK</Label>
        <Body style={!v.trust_ok ? { color: color.blaze } : undefined}>
          {v.trust_ok ? 'Clean. ' : 'Crossed a line. '}
          {v.trust_note}
        </Body>
      </Card>

      <Card>
        <Label>WHAT THEY WERE HIDING</Label>
        {HIDDEN.map(([name, k]) => (
          <View key={k} style={s.hidden}>
            <Body style={{ flex: 1 }}>
              {name}: {round.buyer[k]}
            </Body>
            <Label hot={!v.found[k]} style={{ color: v.found[k] ? color.ok : color.blaze }}>
              {v.found[k] ? 'FOUND' : 'MISSED'}
            </Label>
          </View>
        ))}
        <Label style={{ marginTop: space.sm }}>
          DECIDES WITH: {round.buyer.decision_group}
        </Label>
      </Card>

      {v.redo.buyer_line ? (
        <Card hot>
          <Label hot>RE-DO THE MOMENT YOU LOST THEM</Label>
          <Quote>{v.redo.buyer_line}</Quote>
          <Body dim>{v.redo.why}</Body>
          <Field label="Say it again. Better." value={attempt} onChange={setAttempt} multiline />
          <Button title={judging ? 'Judging…' : 'Throw it'} disabled={judging || !attempt.trim()} onPress={throwIt} />
          {redo ? (
            <View style={{ marginTop: space.lg }}>
              <Head size="md" style={{ color: redo.verdict === 'Landed' ? color.ok : color.bone }}>
                {redo.verdict}
              </Head>
              <Body>{redo.why}</Body>
              {redo.ladder ? <Label style={{ marginTop: space.xs }}>{`+${redo.ladder} LADDER POINTS`}</Label> : null}
              {redo.model ? (
                <>
                  <Label style={{ marginTop: space.md }}>METIS WOULD SAY</Label>
                  <Quote>{redo.model}</Quote>
                </>
              ) : null}
            </View>
          ) : null}
        </Card>
      ) : null}

      <Card>
        <Label>IF-THEN PLAN FOR THE WEEK</Label>
        <Body big style={{ marginTop: space.xs }}>
          {v.plan}
        </Body>
      </Card>
      <Card>
        <Label>NEXT DRILL, SET BY THIS ROUND</Label>
        <Body strong style={{ marginTop: space.xs }}>
          {nextDrill.name}. <Body>{v.next_why}</Body>
        </Body>
      </Card>

      {Platform.OS !== 'web' && !state.remind?.asked ? <RemindAsk /> : null}

      <Button
        title="Go again"
        onPress={() => {
          setRound(null);
          router.replace({ pathname: '/agon', params: { drill: nextDrill.id } });
        }}
      />
      <Button
        kind="ghost"
        title="Back to home"
        onPress={() => {
          setRound(null);
          router.replace('/');
        }}
      />
    </Screen>
  );
}

/** After a round, once: offer a daily nudge at about this time of day. */
function RemindAsk() {
  const { update } = useStore();
  const [at] = useState(() => suggestTime());
  const [note, setNote] = useState('');
  const yes = async () => {
    const ok = await allowReminders();
    update((s) => ({ ...s, remind: { on: ok, at, asked: true } }));
    if (ok) track('reminders_on', { at, from: 'verdict' });
    else setNote('Notifications are off for Metis on this phone. You can turn them on later in Settings.');
  };
  if (note) return <Body dim style={{ marginTop: space.md }}>{note}</Body>;
  return (
    <Card>
      <Label>SAME TIME TOMORROW?</Label>
      <Body style={{ marginTop: space.xs }}>
        A set time turns training into a habit. Metis can nudge you once a day at {timeName(at)}, only on days you have not trained yet.
      </Body>
      <Button kind="key" title={`Remind me at ${timeName(at)}`} onPress={yes} style={{ marginTop: space.md }} />
      <Button
        kind="ghost"
        title="No thanks"
        onPress={() => update((s) => ({ ...s, remind: { on: false, at, asked: true } }))}
      />
    </Card>
  );
}

const s = StyleSheet.create({
  title: { marginTop: space.lg, borderWidth: 1, borderColor: color.line, borderRadius: 12, padding: space.lg, backgroundColor: color.panel },
  scoreCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    marginTop: space.xl,
    backgroundColor: color.panel,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: 6,
    padding: space.lg,
  },
  best: { fontFamily: font.head, color: color.bone, textTransform: 'uppercase', marginTop: space.sm },
  scoreRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: space.sm },
  score: { fontFamily: font.head, fontSize: 96, marginVertical: -12, color: color.bone },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hidden: {
    flexDirection: 'row',
    gap: space.md,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: color.line,
    paddingVertical: space.sm,
    marginTop: space.xs,
  },
});
