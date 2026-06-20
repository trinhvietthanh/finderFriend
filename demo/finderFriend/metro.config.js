const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Web is disabled for this project (Mapbox native only).
// Stub the mapbox-gl CSS import so Metro never fails resolving it,
// even if a web bundle is accidentally requested.
config.resolver.resolveRequest = (context, moduleName, platform, ...rest) => {
  if (moduleName === 'mapbox-gl/dist/mapbox-gl.css') {
    return {
      type: 'empty',
    };
  }
  return context.resolveRequest(context, moduleName, platform, ...rest);
};

module.exports = config;
