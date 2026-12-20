// Metro config: Expo's defaults, plus one quiet fix.
// Sentry looks for an Expo Router file that SDK 58 no longer has
// (expo-router/build/global-state/router-store). Sentry copes without it, but Metro
// prints a long warning every time. Resolving it to an empty module stops the noise.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

const MISSING = 'expo-router/build/global-state/router-store';
const resolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === MISSING) return { type: 'empty' };
  return (resolve ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
