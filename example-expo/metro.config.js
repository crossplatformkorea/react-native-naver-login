const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');
const pak = require('../package.json');

const library = path.resolve(__dirname, '..');
const libraryModules = path.join(library, 'node_modules') + path.sep;

/**
 * The library is the parent folder and is used from its source, so a change
 * there shows up here without a build. Its own `node_modules` has another
 * version of React Native, and an app can only have one.
 */
const config = getDefaultConfig(__dirname);

config.watchFolders = [...config.watchFolders, library];

config.resolver.blockList = [
  config.resolver.blockList ?? [],
  new RegExp(`^${libraryModules.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`),
].flat();

config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  'react-native': path.join(__dirname, 'node_modules/react-native'),
};

config.resolver.resolveRequest = (context, moduleName, platform) =>
  context.resolveRequest(
    context,
    moduleName === pak.name ? path.join(library, pak.source) : moduleName,
    platform
  );

module.exports = config;
