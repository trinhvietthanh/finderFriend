const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// @rnmapbox/maps ships a web entry that imports `mapbox-gl` (not installed in
// this mobile-only app). Force Metro to the native compiled entry for every
// platform so the web path is never crawled. Remove this if web support is
// added and `mapbox-gl` is installed.
config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  '@rnmapbox/maps': path.resolve(
    __dirname,
    'node_modules/@rnmapbox/maps/lib/module/index.native.js',
  ),
};

module.exports = config;
