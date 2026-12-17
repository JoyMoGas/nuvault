const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

const nativewindDir = path.dirname(require.resolve('nativewind/package.json'));
const cssInteropDir = path.dirname(
  require.resolve('react-native-css-interop/package.json', {
    paths: [nativewindDir],
  })
);

config.transformer = {
  ...config.transformer,
  babelTransformerPath: require.resolve('react-native-svg-transformer'),
};

config.resolver = {
  ...config.resolver,
  assetExts: config.resolver.assetExts.filter((ext) => ext !== 'svg'),
  sourceExts: [...config.resolver.sourceExts, 'svg'],
  extraNodeModules: {
    ...config.resolver.extraNodeModules,
    'react-native-css-interop': cssInteropDir,
  },
};

module.exports = withNativeWind(config, { input: './global.css' });
