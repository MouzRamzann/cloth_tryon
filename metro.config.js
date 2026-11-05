// Learn more https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// 3D models (assets/models/*.glb) are bundled as assets and loaded with expo-asset.
config.resolver.assetExts.push('glb');

module.exports = config;
