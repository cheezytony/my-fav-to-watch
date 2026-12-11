const expoPreset = require.resolve('babel-preset-expo', { paths: [require.resolve('expo/package.json')] });

// react-native-screen-transitions 4.2 has two worklets in bounds/internals/links.js that call each other.
// The worklets Babel plugin captures each one before the other exists, which throws at startup on the web
// ("Cannot access before initialization"). The web runs worklets as plain JavaScript, so that one file
// skips the plugin on the web only. iOS and Android are unchanged.
const SCREEN_TRANSITIONS_LINKS = /react-native-screen-transitions[\\/]lib[\\/][a-z]+[\\/]stores[\\/]bounds[\\/]internals[\\/]links\.js$/;

module.exports = function babelConfig(api) {
  const platform = api.caller((caller) => (caller ? caller.platform : undefined));
  const skipWorklets = platform === 'web';

  return {
    overrides: [
      {
        exclude: skipWorklets ? SCREEN_TRANSITIONS_LINKS : undefined,
        presets: [expoPreset],
      },
      ...(skipWorklets ? [{ test: SCREEN_TRANSITIONS_LINKS, presets: [[expoPreset, { web: { worklets: false, reanimated: false } }]] }] : []),
    ],
  };
};
