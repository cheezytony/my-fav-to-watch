const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const WORKLETS_WEB_SHIM = path.resolve(__dirname, 'src/shims/worklets-web.ts');
const SCREEN_TRANSITIONS = `${path.sep}react-native-screen-transitions${path.sep}`;

// react-native-screen-transitions calls runOnUISync on web, which react-native-worklets does not
// support there. On web only, send that library's worklets import to a small shim (see the file).
const upstreamResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && moduleName === 'react-native-worklets' && context.originModulePath.includes(SCREEN_TRANSITIONS)) {
    return { type: 'sourceFile', filePath: WORKLETS_WEB_SHIM };
  }

  return (upstreamResolve ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
