// The membership screen: one plan, A$15 a week, no free trial (Sean's call).
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { StatusRow } from '@/components/meter';
import { Screen } from '@/components/screen';
import { Body, Button, Head, Label } from '@/components/ui';
import { LINKS, openLink } from '@/lib/links';
import { track } from '@/lib/observe';
import { paymentsOn, useMembership } from '@/lib/purchases';
import { color, font, radius, space } from '@/theme';

const GETS = [
  { n: '01', t: 'Spoken rounds against AI buyers', d: 'Up to 10 a day. Real objections, real pushback, a verdict after every one.' },
  { n: '02', t: 'The full Playbook', d: 'Seven lessons, one per stage, each ending in a drill.' },
  { n: '03', t: 'Ranks and title fights', d: 'Rookie to Kingmaker. Rank only goes up. Form tells you how sharp you are this week.' },
  { n: '04', t: 'Re-do the moment you lost them', d: 'Replay the exact point the buyer went cold and win it back.' },
];

export default function Paywall() {
  const m = useMembership();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    track('paywall_viewed');
  }, []);

  const buy = async () => {
    setBusy(true);
    setNote(null);
    const r = await m.buy();
    setBusy(false);
    if (r === 'done') router.back();
    else if (r === 'failed') setNote('That did not go through. Nothing was charged. Try again in a minute.');
  };

  const restore = async () => {
    setBusy(true);
    const ok = await m.restore();
    setBusy(false);
    setNote(ok ? 'Membership restored.' : 'No membership found on this account.');
  };

  const store = Platform.OS === 'android' ? 'Google Play' : 'Apple ID';

  return (
    <Screen>
      <StatusRow status="METIS / MEMBERSHIP" dot={false} onLogo={() => router.back()} />
      <View style={{ marginTop: space.lg }}>
        <Head size="hero">Too good</Head>
        <Head size="hero" style={{ color: color.blaze, marginTop: -26 }}>
          to
        </Head>
        <Head size="hero" style={{ color: color.blaze, marginTop: -26 }}>
          automate.
        </Head>
      </View>
      <Body big style={{ marginTop: space.md }}>
        Sales is being automated. The reps who stay are the ones who train. This is where you train.
      </Body>

      <View style={s.price}>
        <Label hot>ONE PLAN</Label>
        <View style={s.priceRow}>
          <Text style={s.big}>{m.price.replace(' a week', '')}</Text>
          <Label style={{ marginBottom: 10 }}>/ WEEK</Label>
        </View>
        <Body dim style={{ fontSize: 15 }}>
          Everything in Metis. Cancel any time.
        </Body>
      </View>

      <Label style={{ marginTop: space.xl }}>WHAT YOU GET</Label>
      {GETS.map((g) => (
        <View key={g.n} style={s.get}>
          <Text style={s.n}>{g.n}</Text>
          <View style={{ flex: 1 }}>
            <Body strong>{g.t}</Body>
            <Body dim style={{ marginTop: 2, fontSize: 15 }}>
              {g.d}
            </Body>
          </View>
        </View>
      ))}

      {m.member ? (
        <View style={[s.price, { borderColor: color.ok }]}>
          <Label style={{ color: color.ok }}>YOU&apos;RE A MEMBER</Label>
          <Body style={{ marginTop: space.xs }}>Thanks for backing yourself. Go train.</Body>
        </View>
      ) : paymentsOn ? (
        <Button title={busy ? 'One moment' : `Start for ${m.price}`} disabled={busy || !m.pkg} onPress={buy} />
      ) : (
        <View style={s.price}>
          <Label>COMING WITH THE APP STORE RELEASE</Label>
          <Body dim style={{ marginTop: space.xs, fontSize: 15 }}>
            Payments switch on with the first App Store build. Until then everything is open.
          </Body>
        </View>
      )}
      {note ? <Body style={{ marginTop: space.md, color: color.blaze }}>{note}</Body> : null}

      {paymentsOn && !m.member ? (
        <Pressable onPress={restore} accessibilityRole="button" style={{ marginTop: space.lg }} hitSlop={8}>
          <Label hot>ALREADY A MEMBER? RESTORE ›</Label>
        </Pressable>
      ) : null}

      <Label style={{ marginTop: space.xl, lineHeight: 17, fontSize: 10.5 }}>
        {`Charged to your ${store} when you confirm. Renews every week at the same price unless you cancel at least 24 hours before the week ends. Manage or cancel in your ${store} subscription settings.`}
      </Label>
      {/* Apple requires the terms and privacy policy on a subscription screen. */}
      <View style={s.legal}>
        <Pressable onPress={() => openLink(LINKS.terms)} accessibilityRole="link" hitSlop={8}>
          <Label hot>TERMS OF USE ›</Label>
        </Pressable>
        <Pressable onPress={() => openLink(LINKS.privacy)} accessibilityRole="link" hitSlop={8}>
          <Label hot>PRIVACY POLICY ›</Label>
        </Pressable>
      </View>
      <Button kind="ghost" title="Not now" onPress={() => router.back()} />
    </Screen>
  );
}

const s = StyleSheet.create({
  price: {
    marginTop: space.xl,
    borderWidth: 1,
    borderColor: color.blaze,
    backgroundColor: color.blazeDeep,
    borderRadius: radius.md,
    padding: space.lg,
  },
  priceRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, marginTop: space.xs },
  big: { fontFamily: font.head, fontSize: 64, color: color.bone },
  get: { flexDirection: 'row', gap: space.md, marginTop: space.lg },
  legal: { flexDirection: 'row', gap: space.xl, marginTop: space.lg },
  n: { fontFamily: font.mono, fontSize: 13, color: color.blaze, marginTop: 3, width: 24 },
});
