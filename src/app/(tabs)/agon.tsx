// Agon setup: pick the drill and the difficulty, then Metis builds a buyer
// who is hiding a target, a walk-away, an alternative and a deadline.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Field } from '@/components/field';
import { Screen } from '@/components/screen';
import { Body, Button, Card, Head, Label, Segmented } from '@/components/ui';
import { DIFFICULTIES, DRILLS, drillById, type DrillId } from '@/content/drills';
import { errorText, live, makeBuyer } from '@/lib/coach';
import { useRound } from '@/lib/round';
import { todaysDrill, useStore } from '@/lib/store';
import { color, space } from '@/theme';

export default function Agon() {
  const { state } = useStore();
  const { setRound } = useRound();
  const params = useLocalSearchParams<{ drill?: string }>();
  const [pick, setPick] = useState<DrillId>(todaysDrill(state).drill.id);
  const [diff, setDiff] = useState<1 | 2 | 3>(1);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    const d = params.drill && drillById(params.drill);
    if (d) setPick(d.id);
  }, [params.drill]);

  const start = async () => {
    const drill = drillById(pick)!;
    setBusy(true);
    setErr('');
    try {
      const buyer = await makeBuyer(state.profile!, drill, pick === 'rehearse' ? notes : undefined);
      setRound({ drill, difficulty: diff, buyer, log: [], startedAt: Date.now() });
      router.push('/ring');
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Label>METIS AGON / PRACTICE</Label>
      <Head size="hero" style={{ marginTop: space.sm }}>
        Agon<Head size="hero" style={{ color: color.blaze }}>.</Head>
      </Head>
      <Body style={{ marginTop: space.md }}>
        The gym, not the fight. Drill one weak moment at a time, or run a full call. No clock: it ends when the
        conversation does. Every buyer is hiding a walk-away, a target, an alternative and a deadline. Find them.
      </Body>

      {!live ? (
        <Card>
          <Label hot>DEMO BUYER</Label>
          <Body dim style={{ marginTop: space.xs }}>
            The real coach is not connected yet, so a scripted buyer stands in. Fine for trying the screens, not for training.
          </Body>
        </Card>
      ) : null}

      <Body strong style={{ marginTop: space.xl, marginBottom: space.sm }}>
        Drill
      </Body>
      <View style={{ gap: 6 }}>
        {DRILLS.map((d) => (
          <Button key={d.id} kind="key" title={d.name} sub={d.pitch} selected={pick === d.id} onPress={() => setPick(d.id)} />
        ))}
      </View>

      {pick === 'rehearse' ? (
        <Field
          label="Notes on tomorrow's real buyer"
          value={notes}
          onChange={setNotes}
          multiline
          placeholder="Who they are, what they said last time, what you want from the call"
        />
      ) : null}

      <Body strong style={{ marginTop: space.xl, marginBottom: space.sm }}>
        Difficulty
      </Body>
      <Segmented items={DIFFICULTIES} value={diff} onChange={(v) => setDiff(v as 1 | 2 | 3)} />
      <Label style={{ marginTop: space.sm }}>{DIFFICULTIES[diff - 1].hint}</Label>

      <Button title={busy ? 'Building your buyer…' : 'Ring the bell'} disabled={busy} onPress={start} />
      {err ? <Body style={{ color: color.blaze, marginTop: space.sm }}>{err}</Body> : null}
    </Screen>
  );
}
