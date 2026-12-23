import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  addNaverUrlHandlerToAppDelegate,
  addNaverUrlHandlerToSceneDelegate,
  hasNaverUrlHandler,
} from '../src/urlHandler';

/** Files copied verbatim from `expo-template-bare-minimum` of each SDK. */
const fixture = (name: string) =>
  readFileSync(join(__dirname, 'fixtures', name), 'utf8');

const count = (contents: string, text: string) =>
  contents.split(text).length - 1;

describe('AppDelegate', () => {
  it.each(['54', '57'])(
    'handles the URL before the default handling on SDK %s',
    (sdk) => {
      const result = addNaverUrlHandlerToAppDelegate(
        fixture(`AppDelegate.sdk${sdk}.swift`),
        'navertest'
      );

      expect(result).toMatch(/import Expo\nimport NaverThirdPartyLogin\n/);
      expect(result.slice(result.indexOf('open url: URL'))).toMatch(
        /-> Bool \{\n {4}if url\.scheme == "navertest" \{\n {6}return NaverThirdPartyLoginConnection\.getSharedInstance\(\)\.application\(app, open: url, options: options\)\n {4}\}\n {4}return super/
      );
    }
  );

  it('leaves the SDK 58 template alone, which has no URL function', () => {
    const contents = fixture('AppDelegate.sdk58.swift');

    expect(addNaverUrlHandlerToAppDelegate(contents, 'navertest')).toBe(
      contents
    );
  });

  it('changes nothing the second time', () => {
    const once = addNaverUrlHandlerToAppDelegate(
      fixture('AppDelegate.sdk57.swift'),
      'navertest'
    );

    expect(addNaverUrlHandlerToAppDelegate(once, 'navertest')).toBe(once);
  });
});

describe('SceneDelegate', () => {
  it('overrides the scene URL function on SDK 58', () => {
    const result = addNaverUrlHandlerToSceneDelegate(
      fixture('SceneDelegate.sdk58.swift'),
      'navertest'
    );

    expect(result).toBe(`internal import Expo
import NaverThirdPartyLogin

@objc(SceneDelegate)
class SceneDelegate: ExpoAppSceneDelegate {
  override func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    if let naverContext = URLContexts.first(where: { $0.url.scheme == "navertest" }) {
      NaverThirdPartyLoginConnection.getSharedInstance().scene(scene, openURLContexts: [naverContext])
      let otherContexts = URLContexts.filter { $0 != naverContext }
      if !otherContexts.isEmpty { self.scene(scene, openURLContexts: otherContexts) }
      return
    }
    super.scene(scene, openURLContexts: URLContexts)
  }

  // Extension point for config plugins.
}
`);
  });

  it('extends the function another plugin added instead of adding a second one', () => {
    const contents = `internal import Expo
import kakao_login

class SceneDelegate: ExpoAppSceneDelegate {
  override func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) {
    super.scene(scene, openURLContexts: contexts)
  }
}
`;
    const result = addNaverUrlHandlerToSceneDelegate(contents, 'navertest');

    expect(count(result, 'openURLContexts contexts:')).toBe(1);
    expect(result).toContain('= contexts.first(where:');
    expect(result.indexOf('getSharedInstance')).toBeLessThan(
      result.indexOf('super.scene(')
    );
  });

  it('changes nothing the second time', () => {
    const once = addNaverUrlHandlerToSceneDelegate(
      fixture('SceneDelegate.sdk58.swift'),
      'navertest'
    );

    expect(addNaverUrlHandlerToSceneDelegate(once, 'navertest')).toBe(once);
  });

  it.each([
    ['an import with a comment', 'internal import Expo // app entry'],
    ['a delegate that only imports UIKit', 'import UIKit'],
  ])('imports the SDK in %s', (_, importLine) => {
    const result = addNaverUrlHandlerToSceneDelegate(
      `${importLine}

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
  }
}
`,
      'navertest'
    );

    expect(
      result.startsWith(`import NaverThirdPartyLogin\n${importLine}\n`)
    ).toBe(true);
    expect(hasNaverUrlHandler(result)).toBe(true);
  });

  it('extends a function whose parameter has no name of its own', () => {
    const result = addNaverUrlHandlerToSceneDelegate(
      `internal import Expo

class SceneDelegate: ExpoAppSceneDelegate {
  override func scene(_ scene: UIScene, openURLContexts: Set<UIOpenURLContext>) {
    super.scene(scene, openURLContexts: openURLContexts)
  }
}
`,
      'navertest'
    );

    expect(count(result, 'func scene(')).toBe(1);
    expect(result).toContain('= openURLContexts.first(where:');
  });

  it('does not touch a delegate it cannot extend, so the plugin can warn', () => {
    const contents =
      'class SceneDelegate: UIResponder, UIWindowSceneDelegate {\n}\n';
    const result = addNaverUrlHandlerToSceneDelegate(contents, 'navertest');

    expect(result).toBe(contents);
    expect(hasNaverUrlHandler(result)).toBe(false);
  });

  it('makes the override as accessible as a public class', () => {
    const result = addNaverUrlHandlerToSceneDelegate(
      `internal import Expo

public class SceneDelegate: ExpoAppSceneDelegate {
}
`,
      'navertest'
    );

    expect(result).toContain('  public override func scene(');
  });

  it('keeps a body written on one line apart from the handler', () => {
    const result = addNaverUrlHandlerToAppDelegate(
      `import Expo

class AppDelegate: ExpoAppDelegate {
  func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool { return true }
}
`,
      'navertest'
    );

    expect(result).toMatch(/\}\n return true \}/);
  });
});
