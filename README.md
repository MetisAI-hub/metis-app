# Metis

AI sales coach for reps in every industry. Version 1 ships two modes:

- **Agon**: practise against an AI buyer who hides a target, a walk-away, an alternative and a deadline. No clock; the buyer ends the round like a real call. Then a verdict scores you stage by stage, with quotes, fixes, a re-do of the moment you lost them and the next drill.
- **Playbook**: the Metis method (7 stages), 22 principles, the inner game and the never-list. Every buyer and verdict is judged against it.

Live (in-call cues) and Review (real call review) come after launch.

## How it is built

| Part | Where | What it does |
|---|---|---|
| Phone app | `src/` | Expo (React Native, TypeScript) with Expo Router. One codebase for iPhone and Android. |
| Screens | `src/app/` | `onboarding`, Home `(tabs)/index`, `(tabs)/agon`, `(tabs)/book`, `ring`, `verdict`, `stage/[key]` |
| Playbook content | `src/content/` | Stages, principles, mindset, never-list, drills |
| Coach server | `supabase/functions/coach/` | Supabase Edge Function. The only code that talks to Claude (Sonnet 5.5). Holds the API key; the app never does. |

The app points at the Metis Supabase project (Singapore). The coach is deployed there under the slug `super-action` (code: `supabase/functions/coach`). Set `EXPO_PUBLIC_DEMO=1` to use the **scripted demo buyer** (`src/lib/demo.ts`) instead; it is not the real coach.

## Run it

```bash
npm install
npx expo start
```

Scan the QR code with the Expo Go app on your phone, or press `w` for a browser preview.

## Turn on the real coach

1. Create a Supabase project and an Anthropic API key (Claude Console).
2. Deploy the coach and give it the key:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase secrets set ANTHROPIC_API_KEY=<your key>
   npx supabase functions deploy coach
   ```
3. In the dashboard, open the `coach` function's settings and turn **off** "Enforce JWT verification" (the app sends the publishable key, which is not a JWT).

Set a monthly spend cap and a 50% alert in the Claude Console before real users arrive.

## Next build steps

Sign-in and profiles in Supabase (and account deletion), per-user daily round limits in the coach, voice rounds (Deepgram), the Ladder and reminders, RevenueCat paywall, then TestFlight / Play closed beta.

## Talking in the ring

The buyer speaks with a natural Deepgram Aura-2 voice (one per buyer, Australian
first), fetched through the coach's `speak` action. The rep holds the mic button;
the recording goes to the coach, which sends it to Deepgram (Nova-3) and returns
the text. Both need `DEEPGRAM_API_KEY` in the Supabase Edge Function secrets and
the function redeployed. Without the key the buyer falls back to the phone's own
voice and the rep is switched to typing.

## Accounts and the daily limit

Reps sign in with a code sent to their email (no passwords). Their corner,
scores and rounds are saved to the `profiles` table, so a new phone picks up
where the old one left off. The coach checks who is calling on every request
and counts it in the `usage` table: 10 new rounds and 600 coach calls a day
by default (change with the Supabase secrets `METIS_DAILY_ROUNDS` and
`METIS_DAILY_CALLS`). "Delete my account" is in Edit corner.

One-time setup: run `supabase/setup.sql` in the Supabase SQL Editor, add
`{{ .Token }}` to the Magic Link email template so the email carries a code,
and redeploy the coach. Demo builds (`EXPO_PUBLIC_DEMO=1`) skip sign-in.

## The Ladder and Camps

The Ladder ranks reps by the points their scored rounds and re-dos earn each week and each camp (month). The coach adds the points on the server (`ladder_add`), so run the latest `supabase/setup.sql` in the Supabase SQL editor and redeploy the coach after pulling this change. Until then the app still works: rounds simply earn no points and the Ladder screen says it is not switched on yet.

Handles are checked on the server before they go on the board (`ladder_handle_ok` in `supabase/setup.sql`): swear words, slurs and names that pretend to be Metis are turned away, including the usual spelling tricks. The word lists are in that function, so run `setup.sql` again after changing them.

Camps are monthly and need no server setup. The camp themes, the month's work and the score to win are in `src/lib/camp.ts`.

## Opponents

On the fight card a rep can pick an opponent: a buyer type with its own way of fighting (The Talker, The Clock, The Skeptic, The Vault, The Shark, The Expert). Score 70 or more to beat one; the best score against each is kept in `state.beaten`. Harder opponents open with rank (a tester account has them all). The names, lines and ranks are in `src/content/opponents.ts`. The words that shape the buyer are in the coach (`PERSONAS` in `supabase/functions/coach/index.ts`), so redeploy the coach after pulling this change; with an older coach the pick is ignored and a normal buyer turns up. Title fights, camp fights and "Rehearse tomorrow's call" take no opponent.

## Reminders

One local notification a day at the time the rep picks (`src/lib/reminders.ts`). The phone schedules the next 7 days itself, then comeback nudges 10, 14, 21 and 30 days after the app was last open, and does it all again whenever the app opens or a round, re-do or lesson is saved. Training today cancels today's reminder. The words change with the rep's state: form slipping after 2 days off, the camp's last 5 days, otherwise today's drill. The day 30 one says it is the last.

Reps turn it on during setup (optional, after the five answers), in their corner (Edit corner, REMINDERS), or with "Remind me at …" on the verdict after their first round. There is no server and no push key: `expo-notifications` runs with `enableRemoteNotifications: false`, so the app needs no push entitlement. Needs a native build; it does nothing on the web.

## Tester accounts

A tester account has every title fight open and can set its own rank on the Ranks page. Turn it on in the Supabase SQL editor (put in the tester's email):

```sql
update public.profiles set state = state || '{"tester": true}'::jsonb
where id = (select id from auth.users where email = 'you@example.com');
```

Close the app before you run it, then open it again. Use `'{"tester": false}'` to turn it off.

## App Review account

Apple's reviewers cannot read the email a sign-in code goes to, so the sign-in screen has a second path, "I was given a password". It only works for an account that has a password set, and the app never sets one. To make the review account: in Supabase open Authentication, Users, Add user, Create new user, type an email and a password, and tick Auto Confirm User. Put that email and password in the App Review notes in App Store Connect, never in this repo.

## TestFlight build (iPhone)

Needs: an Apple Developer account (US$99 a year) and the Expo account you use in Expo Go.

```
npx eas-cli@latest login
npx eas-cli@latest build -p ios --profile production --auto-submit
```

Answer yes when it offers to sign in to Apple and make the certificates. The build runs on Expo's servers (about 15 to 30 minutes) and then uploads to App Store Connect, where it appears under TestFlight. Bundle id: `com.metissales.app`.

`react-native-purchases` is pinned to 11.1.1 on purpose. Versions 12.x need the `PurchasesHybridCommon` 21.x iOS pods, which are not on the CocoaPods index, so the iPhone build fails at "Install pods". Do not upgrade it (or add `react-native-purchases-ui`) without checking that first.
