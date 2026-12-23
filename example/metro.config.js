const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const pak = require('../package.json');

const library = path.resolve(__dirname, '..');
const libraryModules = path.join(library, 'node_modules') + path.sep;

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * The library is the parent folder and is used from its source, so a change
 * there shows up here without a build. Its own `node_modules` has another
 * version of React Native, and an app can only have one.
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  watchFolders: [library],
  resolver: {
    blockList: new RegExp(
      `^${libraryModules.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`
    ),
    extraNodeModules: {
      'react-native': path.join(__dirname, 'node_modules/react-native'),
    },
    resolveRequest: (context, moduleName, platform) =>
      context.resolveRequest(
        context,
        moduleName === pak.name ? path.join(library, pak.source) : moduleName,
        platform
      ),
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
