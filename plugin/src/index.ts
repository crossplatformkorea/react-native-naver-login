import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ConfigPlugin } from '@expo/config-plugins';
import {
  withAppDelegate,
  withDangerousMod,
  withInfoPlist,
  WarningAggregator,
} from '@expo/config-plugins';
import {
  addNaverUrlHandlerToAppDelegate,
  addNaverUrlHandlerToSceneDelegate,
  hasNaverUrlHandler,
  migrateOldNaverSdk,
  usesOldNaverSdk,
} from './urlHandler';
import { updateNaverUrlTypes } from './urlTypes';

interface NaverLoginPluginProps {
  urlScheme: string;
}

const NAVER_LAUNCH_SERVICE_QUERIES_SCHEMES = [
  'naversearchapp',
  'naversearchthirdlogin',
];

const NAVER_HEADER_IMPORT_STRING = '#import <RNNaverLogin/RNNaverLogin.h>';

const createNaverLinkingString = (
  urlScheme: string
) => `if ([url.scheme isEqualToString:@"${urlScheme}"]) {
    return [RNNaverLogin handleOpenUrl:url];
  }`;

const modifyInfoPlist: ConfigPlugin<NaverLoginPluginProps> = (
  config,
  { urlScheme }
) => {
  return withInfoPlist(config, (config) => {
    if (!Array.isArray(config.modResults.LSApplicationQueriesSchemes)) {
      config.modResults.LSApplicationQueriesSchemes =
        NAVER_LAUNCH_SERVICE_QUERIES_SCHEMES;
    } else {
      NAVER_LAUNCH_SERVICE_QUERIES_SCHEMES.forEach((scheme) => {
        if (!config.modResults.LSApplicationQueriesSchemes?.includes(scheme)) {
          config.modResults.LSApplicationQueriesSchemes?.push(scheme);
        }
      });
    }

    // `modRawConfig` is what the app wrote in its own config. By now
    // `config.ios.infoPlist` also holds the values of the last prebuild.
    config.modResults.CFBundleURLTypes = updateNaverUrlTypes(
      config.modResults.CFBundleURLTypes,
      urlScheme,
      config.modRawConfig.ios?.infoPlist?.CFBundleURLTypes
    );

    return config;
  });
};

const getSceneDelegatePath = (modRequest: {
  platformProjectRoot: string;
  projectName?: string;
}) =>
  join(
    modRequest.platformProjectRoot,
    modRequest.projectName ?? '',
    'SceneDelegate.swift'
  );

const modifyContents = (contents: string, urlScheme: string) => {
  contents = migrateOldNaverSdk(contents);

  if (!contents.includes(NAVER_HEADER_IMPORT_STRING)) {
    contents = contents.replace(
      '#import <React/RCTLinkingManager.h>',
      `#import <React/RCTLinkingManager.h>
${NAVER_HEADER_IMPORT_STRING}`
    );
  }

  const naverLinkingString = createNaverLinkingString(urlScheme);

  if (!contents.includes(naverLinkingString)) {
    contents = contents.replace(
      'options:(NSDictionary<UIApplicationOpenURLOptionsKey,id> *)options {',
      `options:(NSDictionary<UIApplicationOpenURLOptionsKey,id> *)options {
  ${naverLinkingString}
`
    );
  }

  return contents;
};

/** Warns when a file still needs the SDK from before 6.0.0. */
const warnAboutOldNaverSdk = (...files: string[]): boolean => {
  const isUsed = files.some(usesOldNaverSdk);

  if (isUsed) {
    WarningAggregator.addWarningIOS(
      '@react-native-seoul/naver-login',
      'AppDelegate or SceneDelegate uses NaverThirdPartyLogin, which this library no longer installs, so the iOS build will fail. Use RNNaverLogin instead.',
      'https://github.com/crossplatformkorea/react-native-naver-login#추가-작업---ios-'
    );
  }

  return isUsed;
};

const modifyAppDelegate: ConfigPlugin<NaverLoginPluginProps> = (
  config,
  { urlScheme }
) => {
  return withAppDelegate(config, async (config) => {
    if (['objc', 'objcpp'].includes(config.modResults.language)) {
      config.modResults.contents = modifyContents(
        config.modResults.contents,
        urlScheme
      );
      warnAboutOldNaverSdk(config.modResults.contents);

      return config;
    }

    config.modResults.contents = addNaverUrlHandlerToAppDelegate(
      config.modResults.contents,
      urlScheme
    );

    const sceneDelegatePath = getSceneDelegatePath(config.modRequest);
    // iOS hands the URL to the scene delegate of an app that has one, and never
    // calls the function in AppDelegate then.
    const receivingDelegate = existsSync(sceneDelegatePath)
      ? await readFile(sceneDelegatePath, 'utf8')
      : config.modResults.contents;

    if (warnAboutOldNaverSdk(config.modResults.contents, receivingDelegate)) {
      return config;
    }

    // Without a handler the prebuild still succeeds, but `login()` never
    // settles once the Naver app returns to this one. Say so here instead.
    if (!hasNaverUrlHandler(receivingDelegate)) {
      WarningAggregator.addWarningIOS(
        '@react-native-seoul/naver-login',
        'Could not find where to handle the Naver callback URL, so login() will not complete after the Naver app returns to the app. Handle it in AppDelegate.swift or SceneDelegate.swift yourself.',
        'https://github.com/crossplatformkorea/react-native-naver-login#추가-작업---ios-'
      );
    }

    return config;
  });
};

const modifySceneDelegate: ConfigPlugin<NaverLoginPluginProps> = (
  config,
  { urlScheme }
) => {
  return withDangerousMod(config, [
    'ios',
    async (config) => {
      const sceneDelegatePath = getSceneDelegatePath(config.modRequest);

      // Templates before Expo SDK 58 have no scene delegate.
      if (!existsSync(sceneDelegatePath)) {
        return config;
      }

      const contents = await readFile(sceneDelegatePath, 'utf8');
      const newContents = addNaverUrlHandlerToSceneDelegate(
        contents,
        urlScheme
      );

      if (newContents !== contents) {
        await writeFile(sceneDelegatePath, newContents);
      }

      return config;
    },
  ]);
};

const withNaverLogin: ConfigPlugin<NaverLoginPluginProps> = (config, props) => {
  config = modifyInfoPlist(config, props);
  config = modifyAppDelegate(config, props);
  config = modifySceneDelegate(config, props);

  return config;
};

export default withNaverLogin;
