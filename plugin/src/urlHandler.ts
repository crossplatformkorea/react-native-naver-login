/**
 * Source transforms that hand the Naver callback URL to the Naver SDK.
 *
 * They are plain string -> string functions so they can be tested against the
 * files Expo really generates, without running a prebuild.
 */

const NAVER_IMPORT = 'import RNNaverLogin';

const NAVER_HANDLER = 'RNNaverLogin.handleOpen';

// `import Expo`, or `internal import Expo` since SDK 55.
const EXPO_IMPORT_REGEX = /^(?:\w+[ \t]+)?import Expo[ \t]*$/m;

// `func application(_ app: UIApplication, open url: URL, options: ...) -> Bool {`
const APP_OPEN_URL_REGEX =
  /func\s+application\s*\(\s*_\s+\w+\s*:\s*UIApplication\s*,\s*open\s+(\w+)\s*:\s*URL\s*,\s*options(?:\s+\w+)?\s*:[^()]*\)[^{]*\{/;

// `func scene(_ scene: UIScene, openURLContexts URLContexts: Set<...>) {`
const SCENE_OPEN_URL_REGEX =
  /func\s+scene\s*\(\s*_\s+(\w+)\s*:\s*UIScene\s*,\s*openURLContexts(?:\s+(\w+))?\s*:[^()]*\)[^{]*\{/;

const EXPO_SCENE_DELEGATE_REGEX =
  /(?:\b(public|open)\s+(?:final\s+)?)?class\s+\w+\s*:\s*[^{]*\bExpoAppSceneDelegate\b[^{]*\{/;

export const hasNaverUrlHandler = (contents: string): boolean =>
  contents.includes(NAVER_HANDLER);

/** Whether the file uses the Naver SDK this library had before 6.0.0. */
export const usesOldNaverSdk = (contents: string): boolean =>
  /\bNaverThirdPartyLogin/.test(contents);

const OLD_CONNECTION =
  /NaverThirdPartyLoginConnection\.getSharedInstance\(\)[?!]?\./.source;

/**
 * Replaces the calls to the Naver SDK this library had before 6.0.0, which no
 * longer compile. They come from an earlier prebuild or from the README.
 *
 * A file that uses the old SDK in another way keeps that part, and
 * `usesOldNaverSdk` still tells.
 */
export const migrateOldNaverSdk = (contents: string): string => {
  const result = contents
    .replace(
      new RegExp(
        `${OLD_CONNECTION}application\\(\\s*\\w+,\\s*open:\\s*(\\w+),\\s*options:\\s*\\w+\\s*\\)`,
        'g'
      ),
      `${NAVER_HANDLER}($1)`
    )
    .replace(
      new RegExp(
        `${OLD_CONNECTION}scene\\(\\s*\\w+,\\s*openURLContexts:\\s*\\[(\\w+)\\]\\s*\\)`,
        'g'
      ),
      `${NAVER_HANDLER}($1.url)`
    )
    .replace(
      /\[\[NaverThirdPartyLoginConnection getSharedInstance\]\s*application:\w+\s+openURL:(\w+)\s+options:\w+\]/g,
      '[RNNaverLogin handleOpenUrl:$1]'
    );

  const migrated = result
    .replace(/^import NaverThirdPartyLogin[ \t]*$/m, NAVER_IMPORT)
    .replace(
      '#import <NaverThirdPartyLogin/NaverThirdPartyLoginConnection.h>',
      '#import <RNNaverLogin/RNNaverLogin.h>'
    );

  // Keep the import while something still needs it.
  return usesOldNaverSdk(migrated) ? result : migrated;
};

/**
 * The handlers this plugin has generated, with the scheme between the groups.
 * The ones from before 6.0.0 look like this after `migrateOldNaverSdk`.
 *
 * They match its output to the space, so a handler the app wrote itself does
 * not match and is left alone.
 */
const GENERATED_HANDLER_REGEXES = [
  // AppDelegate, 5.1.0 and newer
  /(\n {4}if (\w+)\.scheme == ")[^"\n]*(" \{\n {6}return RNNaverLogin\.handleOpen\(\2\)\n {4}\}\n)/,
  // AppDelegate, before 5.1.0
  /(if \((url)\.scheme == ")[^"\n]*("\) \{\n {8}return RNNaverLogin\.handleOpen\(url\)\n {6}\}\n)/,
  // SceneDelegate
  /(\n {4}if let naverContext = (\w+)\.first\(where: \{ \$0\.url\.scheme == ")[^"\n]*(" \}\) \{\n {6}RNNaverLogin\.handleOpen\(naverContext\.url\)\n)/,
];

/** Points a handler from an earlier prebuild at the current scheme. */
const updateGeneratedScheme = (contents: string, urlScheme: string): string =>
  GENERATED_HANDLER_REGEXES.reduce(
    (result, regex) =>
      result.replace(
        regex,
        (_, before: string, _name: string, after: string) =>
          `${before}${urlScheme}${after}`
      ),
    contents
  );

const addNaverImport = (contents: string): string => {
  if (contents.includes(NAVER_IMPORT)) {
    return contents;
  }

  // A delegate the app wrote itself may not import Expo on a line of its own.
  return EXPO_IMPORT_REGEX.test(contents)
    ? contents.replace(
        EXPO_IMPORT_REGEX,
        (expoImport) => `${expoImport}\n${NAVER_IMPORT}`
      )
    : `${NAVER_IMPORT}\n${contents}`;
};

const insertAfter = (
  contents: string,
  match: RegExpExecArray,
  insertion: string
): string => {
  const offset = match.index + match[0].length;

  const rest = contents.slice(offset);

  // Keep the body of a function written on one line off the inserted line.
  return `${contents.slice(0, offset)}\n${insertion}${/^\s*\n/.test(rest) ? '' : '\n'}${rest}`;
};

/**
 * Handles the callback in `application(_:open:options:)`.
 *
 * Returns the contents unchanged when the function does not exist, which is the
 * case for the scene-based template of Expo SDK 58 and newer.
 */
export const addNaverUrlHandlerToAppDelegate = (
  contents: string,
  urlScheme: string
): string => {
  contents = migrateOldNaverSdk(contents);

  if (hasNaverUrlHandler(contents)) {
    return addNaverImport(updateGeneratedScheme(contents, urlScheme));
  }

  const match = APP_OPEN_URL_REGEX.exec(contents);

  if (!match) {
    return contents;
  }

  const url = match[1];

  return addNaverImport(
    insertAfter(
      contents,
      match,
      `    if ${url}.scheme == "${urlScheme}" {
      return ${NAVER_HANDLER}(${url})
    }`
    )
  );
};

const createSceneHandler = (
  scene: string,
  urlContexts: string,
  urlScheme: string
): string =>
  `    if let naverContext = ${urlContexts}.first(where: { $0.url.scheme == "${urlScheme}" }) {
      ${NAVER_HANDLER}(naverContext.url)
      let otherContexts = ${urlContexts}.filter { $0 != naverContext }
      if !otherContexts.isEmpty { self.scene(${scene}, openURLContexts: otherContexts) }
      return
    }`;

/**
 * Handles the callback in `scene(_:openURLContexts:)`.
 *
 * iOS delivers URLs to the scene delegate once an app adopts the scene life
 * cycle, and Expo SDK 58 generates a `SceneDelegate.swift` for it. Handling the
 * URL here, before `super`, also keeps it away from React Native's `Linking`:
 * `ExpoAppSceneDelegate` forwards whatever reaches it, and a router would then
 * try to open the callback URL as a screen.
 *
 * Returns the contents unchanged when the class is not one this can extend.
 */
export const addNaverUrlHandlerToSceneDelegate = (
  contents: string,
  urlScheme: string
): string => {
  contents = migrateOldNaverSdk(contents);

  if (hasNaverUrlHandler(contents)) {
    return addNaverImport(updateGeneratedScheme(contents, urlScheme));
  }

  // Another plugin, or the app itself, already overrides the function.
  const existing = SCENE_OPEN_URL_REGEX.exec(contents);

  if (existing) {
    const [, scene, urlContexts = 'openURLContexts'] = existing;

    return addNaverImport(
      insertAfter(
        contents,
        existing,
        createSceneHandler(scene!, urlContexts, urlScheme)
      )
    );
  }

  const sceneDelegate = EXPO_SCENE_DELEGATE_REGEX.exec(contents);

  if (!sceneDelegate) {
    return contents;
  }

  // Swift wants an override to be as accessible as its class.
  const access = sceneDelegate[1] ? 'public ' : '';

  return addNaverImport(
    insertAfter(
      contents,
      sceneDelegate,
      `  ${access}override func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
${createSceneHandler('scene', 'URLContexts', urlScheme)}
    super.scene(scene, openURLContexts: URLContexts)
  }
`
    )
  );
};
