// Has the rep said yes to their rounds being handled by the outside AI services
// (Deepgram hears the voice, Anthropic's Claude plays the buyer and scores)?
// The store keeps the answer on the account (state.aiOk) and mirrors it here,
// so the coach can refuse to send anything without it. Apple requires the app
// to ask before personal data goes to a third-party AI.
let allowed = false;

export function setAiAllowed(v: boolean) {
  allowed = v;
}

export const aiAllowed = () => allowed;
