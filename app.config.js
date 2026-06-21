// app.config.js extends app.json — adds native plugins that need dynamic values.
const base = require("./app.json");

/** @type {import('expo/config').ExpoConfig} */
module.exports = {
  ...base.expo,
  plugins: [
    ...base.expo.plugins,
    "@maplibre/maplibre-react-native",
  ],
};
