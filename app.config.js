// app.config.js extends app.json — adds native plugins that need dynamic values.
const base = require("./app.json");

/** @type {import('expo/config').ExpoConfig} */
module.exports = {
  ...base.expo,
  extra: {
    expoPublicApiKey: process.env.EXPO_PUBLIC_API_URL,
    mapboxAccessToken: process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN,
  },
};
