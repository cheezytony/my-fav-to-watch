// Web-only stand-in for react-native-worklets, used by react-native-screen-transitions.
// That library calls runOnUISync when a screen is dismissed, and worklets throws for it on web.
// On web every worklet already runs on the JS thread, so calling the function in place is the
// same thing. Everything else is passed through untouched. Wired up in metro.config.js.
export * from 'react-native-worklets';

export const runOnUISync = <Args extends unknown[], Result>(worklet: (...args: Args) => Result, ...args: Args): Result =>
  worklet(...args);
