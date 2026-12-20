// Corner setup: five answers that every buyer, verdict and drill is built around.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Field, Q } from '@/components/field';
import { Screen } from '@/components/screen';
import { Body, Button, Head, Label, Segmented } from '@/components/ui';
import { CALL_TYPES, LEVELS } from '@/content/drills';
import { STAGES, type StageKey } from '@/content/playbook';
import { useAuth, signOut } from '@/lib/auth';
import { deleteAccount, errorText } from '@/lib/coach';
import { forgetLocal, useStore, type CallType, type Level } from '@/lib/store';
import { live } from '@/lib/supabase';
import { color, space } from '@/theme';

export default function Onboarding() {
  const { state, update, reset } = useStore();
  const editing = !!state.profile;
  const [sell, setSell] = useState(state.profile?.sell ?? '');
  const [who, setWho] = useState(state.profile?.who ?? '');
  const [call, setCall] = useState<CallType | undefined>(state.profile?.call);
  const [level, setLevel] = useState<Level | undefined>(state.profile?.level);
  const [lose, setLose] = useState<StageKey | undefined>(state.profile?.lose);
  const [err, setErr] = useState('');
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const { email } = useAuth();

  const leave = async () => {
    await forgetLocal();
    await signOut();
  };

  const remove = async () => {
    if (!confirmDelete) return setConfirmDelete(true);
    setBusy(true);
    setErr('');
    try {
      await deleteAccount();
      await leave();
    } catch (e) {
      setErr(errorText(e));
      setBusy(false);
    }
  };

  const save = () => {
    if (!sell.trim()) return setErr('Tell Metis what you sell. Everything is built on it.');
    if (!call || !level || !lose) return setErr('Answer all five. It takes ten seconds.');
    update((s) => ({ ...s, profile: { sell: sell.trim(), who: who.trim(), call, level, lose } }));
    router.replace(state.toured ? '/' : '/tour');
  };

  return (
    <Screen>
      <Label>METIS / CORNER SETUP</Label>
      {/* One Text per line so the lines sit tight without clipping Anton on iPhone. */}
      <Head size="hero" style={{ marginTop: space.sm }}>
        {editing ? 'Your' : 'Get in'}
      </Head>
      <Head size="hero" style={{ color: color.blaze, marginTop: -26 }}>
        {editing ? 'corner.' : 'the corner.'}
      </Head>
      <Body dim style={{ marginTop: space.md }}>
        Five answers. Metis builds every buyer, verdict and drill around them.
      </Body>

      <Field label="What do you sell?" value={sell} onChange={setSell} placeholder="e.g. Solar systems to homeowners" />
      <Field label="Who do you sell to?" value={who} onChange={setWho} placeholder="e.g. Families in the outer suburbs" />

      <Q>Most of your calls are</Q>
      <Segmented items={CALL_TYPES} value={call} onChange={(v) => setCall(v as CallType)} columns={2} />

      <Q>Your level</Q>
      <Segmented items={LEVELS} value={level} onChange={(v) => setLevel(v as Level)} />

      <Q>Where do you lose deals?</Q>
      <View style={{ gap: 6 }}>
        {STAGES.slice(1, 6).map((s) => (
          <Button
            key={s.key}
            kind="key"
            title={s.name}
            sub={s.flags.slice(0, 2).join(', ')}
            selected={lose === s.key}
            onPress={() => setLose(s.key)}
          />
        ))}
      </View>

      <Button title={editing ? 'Save my corner' : 'Ready. Ring the bell.'} onPress={save} />
      {err ? <Body style={{ color: color.blaze, marginTop: space.sm }}>{err}</Body> : null}

      {editing ? (
        <>
          <Button kind="ghost" title="Back" onPress={() => router.back()} />
          <Button kind="ghost" title="How Metis works (the walkthrough)" onPress={() => router.push('/tour')} />
          <Button
            kind="ghost"
            title={confirmWipe ? 'Tap again to wipe every score and round' : 'Wipe my corner and start again'}
            onPress={() => {
              if (!confirmWipe) return setConfirmWipe(true);
              reset();
              router.replace('/onboarding');
            }}
            style={{ marginTop: space.xl }}
          />
          {live ? (
            <>
              <Label style={{ marginTop: space.xl }}>{`ACCOUNT / ${email ?? ''}`.toUpperCase()}</Label>
              <Button kind="ghost" title="Metis membership" onPress={() => router.push('/paywall')} />
              <Button kind="ghost" title="Sign out" disabled={busy} onPress={leave} />
              <Button
                kind="ghost"
                title={confirmDelete ? 'Tap again: delete my account and everything in it' : 'Delete my account'}
                disabled={busy}
                onPress={remove}
              />
              {confirmDelete && err ? <Body style={{ color: color.blaze, marginTop: space.sm }}>{err}</Body> : null}
            </>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
