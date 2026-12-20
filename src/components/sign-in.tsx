// Sign in with a code sent by email. No passwords to forget; the first sign-in
// makes the account. A small second path takes a password, for the few accounts
// we set one on (App Review and test accounts cannot read a code email).
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Q } from '@/components/field';
import { Screen } from '@/components/screen';
import { Body, Button, Head, Label } from '@/components/ui';
import { checkCode, passwordSignIn, sendCode } from '@/lib/auth';
import { color, font, radius, space } from '@/theme';

const isEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

function plain(e: unknown) {
  const m = (e as { message?: string })?.message?.toLowerCase() ?? '';
  if (m.includes('rate limit') || m.includes('security purposes'))
    return 'Too many codes asked for in a short time. Wait a few minutes and try again.';
  if (m.includes('credentials')) return 'That email and password do not match.';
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
  const [byPassword, setByPassword] = useState(false);
  const [password, setPassword] = useState('');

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

  const enter = async () => {
    const e = email.trim().toLowerCase();
    if (!isEmail(e)) return setErr('That does not look like an email address.');
    if (!password) return setErr('Type the password.');
    setErr('');
    setBusy(true);
    try {
      await passwordSignIn(e, password);
      // Signed in: the app takes over from here.
    } catch (x) {
      setErr(plain(x));
      setBusy(false);
    }
  };

  const swap = () => {
    setByPassword((v) => !v);
    setPassword('');
    setErr('');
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
        {byPassword
          ? 'Only for an account that was given a password by Metis. Everyone else signs in with a code.'
          : sent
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
            returnKeyType={byPassword ? 'next' : 'send'}
            onSubmitEditing={byPassword ? undefined : send}
            accessibilityLabel="Your email"
            style={s.input}
          />
          {byPassword ? (
            <View>
              <Q>Password</Q>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Password"
                placeholderTextColor={color.dim}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={enter}
                accessibilityLabel="Password"
                style={s.input}
              />
              <Button title={busy ? 'Checking' : 'Sign me in'} disabled={busy} onPress={enter} style={{ marginTop: space.lg }} />
              <Button kind="ghost" title="Use an email code instead" disabled={busy} onPress={swap} />
            </View>
          ) : (
            <View>
              <Button title={busy ? 'Sending' : 'Send my code'} disabled={busy} onPress={send} style={{ marginTop: space.lg }} />
              <Button kind="ghost" title="I was given a password" disabled={busy} onPress={swap} />
            </View>
          )}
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
