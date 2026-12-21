// The public pages the App Store asks for. They live on metissales.com
// (the repo's website branch). Terms are Apple's standard licence (EULA).
import { Linking } from 'react-native';

export const LINKS = {
  privacy: 'https://metissales.com/privacy',
  support: 'https://metissales.com/support',
  terms: 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/',
} as const;

export const openLink = (url: string) => Linking.openURL(url).catch(() => {});
