// Asks before any personal data goes to the outside AI services that run a
// round: what is sent, who it goes to, and a clear yes or no. Apple requires
// this before data is shared with a third-party AI. The corner opens it again
// so the rep can take the yes back.
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { StatusRow } from '@/components/meter';
import { Screen } from '@/components/screen';
import { Body, Button, Head, Label } from '@/components/ui';
import { setAiAllowed } from '@/lib/consent';
import { LINKS, openLink } from '@/lib/links';
import { track } from '@/lib/observe';
import { useStore } from '@/lib/store';
import { color, radius, space } from '@/theme';

// Keep this list true to what lib/coach sends and to the privacy policy.
const SENT = [
  {
    what: 'YOUR VOICE',
    who: 'Goes to Deepgram, United States',
    why: 'Each recording you make while you hold the talk button, so it can be turned into text. If you type instead, no recording is made.',
  },
  {
    what: 'YOUR WORDS AND CORNER ANSWERS',
    who: 'Go to Anthropic, United States',
    why: 'What you say or type in a round and in a re-do, any notes you add about a buyer, and your corner answers (what you sell, who you sell to, your kind of call and your level), so its Claude AI can play the buyer and score you.',
  },
];

export default function Consent() {
  const { state, update } = useStore();
  const agreed = state.aiOk;

  const agree = () => {
    setAiAllowed(true);
    update((s) => ({ ...s, aiOk: Date.now() }));
    track('ai_allowed');
    router.back();
  };

  const withdraw = () => {
    setAiAllowed(false);
    update((s) => ({ ...s, aiOk: undefined }));
    track('ai_withdrawn');
  };

  return (
    <Screen>
      <StatusRow status="METIS / AI AND YOUR DATA" dot={false} onLogo={() => router.back()} />
      {/* One Text per line so the lines sit tight without clipping Anton on iPhone. */}
      <View style={{ marginTop: space.lg }}>
        <Head size="hero">Your call</Head>
        <Head size="hero" style={{ color: color.blaze, marginTop: -26 }}>
          first.
        </Head>
      </View>
      <Body big style={{ marginTop: space.md }}>
        Two outside AI services run every round. Nothing goes to them until you say yes.
      </Body>

      {SENT.map((x) => (
        <View key={x.what} style={s.card}>
          <Label hot>{x.what}</Label>
          <Body strong style={{ marginTop: space.xs }}>
            {x.who}
          </Body>
          <Body dim style={{ marginTop: 2, fontSize: 15 }}>
            {x.why}
          </Body>
        </View>
      ))}

      <Body dim style={{ marginTop: space.lg, fontSize: 15 }}>
        They use it to run your round. Metis keeps your scores and a one-line headline, not the recording or the words.
        Each company may hold what it receives for a short time under its own terms.
      </Body>
      <Pressable onPress={() => openLink(LINKS.privacy)} accessibilityRole="link" hitSlop={8} style={{ marginTop: space.md }}>
        <Label hot>PRIVACY POLICY ›</Label>
      </Pressable>

      {agreed ? (
        <>
          <View style={[s.card, { borderColor: color.ok, marginTop: space.xl }]}>
            <Label style={{ color: color.ok }}>
              {`YOU SAID YES ON ${new Date(agreed).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })}`}
            </Label>
            <Body dim style={{ marginTop: space.xs, fontSize: 15 }}>
              Take it back and rounds stop until you say yes again. The Playbook, the Ladder and your scores stay.
            </Body>
          </View>
          <Button kind="ghost" title="Back" onPress={() => router.back()} style={{ marginTop: space.lg }} />
          <Button kind="ghost" title="Take back my yes" onPress={withdraw} />
        </>
      ) : (
        <>
          <Button title="Yes, I agree" onPress={agree} />
          <Button kind="ghost" title="Not now" onPress={() => router.back()} />
          <Label style={{ marginTop: space.lg, lineHeight: 17, fontSize: 10.5 }}>
            Without it you can still read the Playbook and the Ladder. Change your answer any time in your corner.
          </Label>
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  card: {
    marginTop: space.lg,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.panel,
    borderRadius: radius.md,
    padding: space.lg,
  },
});
