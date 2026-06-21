const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// @maplibre/maplibre-react-native is native-only — stub it on web so the
// bundler doesn't try to load the native codegen shim and crash.
config.resolver.resolveRequest = (context, moduleName, platform, ...rest) => {
  if (platform === 'web' && moduleName === '@maplibre/maplibre-react-native') {
    return { type: 'empty' };
  }
  return context.resolveRequest(context, moduleName, platform, ...rest);
};

module.exports = config;
