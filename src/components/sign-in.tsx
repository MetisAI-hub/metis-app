// Sign in with a code sent by email. No passwords to forget; the first sign-in
// makes the account.
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Q } from '@/components/field';
import { Screen } from '@/components/screen';
import { Body, Button, Head, Label } from '@/components/ui';
import { checkCode, sendCode } from '@/lib/auth';
import { color, font, radius, space } from '@/theme';

const isEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

function plain(e: unknown) {
  const m = (e as { message?: string })?.message?.toLowerCase() ?? '';
  if (m.includes('rate limit') || m.includes('security purposes'))
    return 'Too many codes asked for in a short time. Wait a few minutes and try again.';
  if (m.includes('expired') || m.includes('invalid') || m.includes('token'))
    return 'That code did not match or has run out. Use the newest email, or send a new code.';
  if (m.includes('network') || m.includes('fetch')) return 'No signal. Check your connection and try again.';
  return 'Something went wrong. Try again.';
}

export function SignIn() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');

  const send = async () => {
    const e = email.trim().toLowerCase();
    if (!isEmail(e)) return setErr('That does not look like an email address.');
    setErr('');
    setBusy(true);
    try {
      await sendCode(e);
      setEmail(e);
      setSent(true);
      setNote(`Code sent to ${e}. Check your inbox (and junk).`);
    } catch (x) {
      setErr(plain(x));
    } finally {
      setBusy(false);
    }
  };

  const check = async () => {
    const c = code.replace(/\D/g, '');
    if (c.length < 6) return setErr('Type the code from the email.');
    setErr('');
    setBusy(true);
    try {
      await checkCode(email, c);
      // Signed in: the app takes over from here.
    } catch (x) {
      setErr(plain(x));
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Label>METIS / SIGN IN</Label>
      <Head size="hero" style={{ marginTop: space.sm }}>
        Step
      </Head>
      <Head size="hero" style={{ color: color.blaze, marginTop: -26 }}>
        inside.
      </Head>
      <Body dim style={{ marginTop: space.md }}>
        {sent
          ? 'We emailed you a code. Type it in and you are in. No password needed.'
          : 'Your email, then a code. No password. Your corner, scores and rounds are saved to it.'}
      </Body>

      {!sent ? (
        <View>
          <Q>Your email</Q>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="you@company.com"
            placeholderTextColor={color.dim}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="send"
            onSubmitEditing={send}
            accessibilityLabel="Your email"
            style={s.input}
          />
          <Button title={busy ? 'Sending' : 'Send my code'} disabled={busy} onPress={send} style={{ marginTop: space.lg }} />
        </View>
      ) : (
        <View>
          <Q>The code</Q>
          <TextInput
            value={code}
            onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 8))}
            placeholder="123456"
            placeholderTextColor={color.dim}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            returnKeyType="go"
            onSubmitEditing={check}
            accessibilityLabel="The code from the email"
            style={[s.input, s.code]}
            autoFocus
          />
          <Button title={busy ? 'Checking' : 'Sign me in'} disabled={busy} onPress={check} style={{ marginTop: space.lg }} />
          {note ? <Body dim style={{ marginTop: space.sm }}>{note}</Body> : null}
          <Button kind="ghost" title="Send a new code" disabled={busy} onPress={send} />
          <Button
            kind="ghost"
            title="Use a different email"
            disabled={busy}
            onPress={() => {
              setSent(false);
              setCode('');
              setErr('');
              setNote('');
            }}
          />
        </View>
      )}
      {err ? <Body style={{ color: color.blaze, marginTop: space.sm }}>{err}</Body> : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  input: {
    fontFamily: font.body,
    fontSize: 16,
    color: color.bone,
    backgroundColor: color.panel,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.sm,
    padding: space.md,
  },
  code: { fontFamily: font.mono, fontSize: 28, letterSpacing: 8, textAlign: 'center' },
});
