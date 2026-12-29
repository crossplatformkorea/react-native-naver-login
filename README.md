# @react-native-seoul/naver-login

[![npm version](http://img.shields.io/npm/v/@react-native-seoul/naver-login.svg)](https://npmjs.org/package/@react-native-seoul/naver-login)
![Android SDK - 5.10.0](https://img.shields.io/badge/Android_SDK-5.10.0-2ea44f)
![iOS SDK - 5.2.1](https://img.shields.io/badge/iOS_SDK-5.2.1-3522ff)

[![downloads](http://img.shields.io/npm/dm/@react-native-seoul/naver-login.svg)](https://npmjs.org/package/@react-native-seoul/naver-login)
[![license](http://img.shields.io/npm/l/@react-native-seoul/naver-login.svg)](https://npmjs.org/package/@react-native-seoul/naver-login)

React Native 네이버 로그인 라이브러리 입니다.

## Supported platforms

![Android](https://img.shields.io/badge/Android-3DDC84?style=for-the-badge&logo=android&logoColor=white)
![iOS](https://img.shields.io/badge/iOS-000000?style=for-the-badge&logo=ios&logoColor=white)

## Supported typing

- TypeScript
- Flow

<img alt="screenshots" src="https://user-images.githubusercontent.com/33388801/196834333-69841305-ebd2-4b59-b02b-b079aafd7523.gif" width=400 />

## Installation

> ❗️ `2.x` 버전은 [2.3.1 태그](https://github.com/crossplatformkorea/react-native-naver-login/tree/2.3.1)의 설치 가이드와 사용법을 따라주세요. 설치할 때는 `@react-native-seoul/naver-login@2.3.1`처럼 버전을 지정해야 합니다.

```shell
# npm
npm install @react-native-seoul/naver-login --save

# yarn
yarn add @react-native-seoul/naver-login
```

### RN version >= `0.60`

- Auto Linking 이 적용됩니다.
- iOS 15.0 이상과 Xcode 16.3 이상이 필요합니다.
- CocoaPods를 사용하는 앱은 추가로 pod 설치가 필요합니다.

```shell
cd ios && pod install
```

#### Swift Package Manager

React Native의 Swift Package Manager(SwiftPM) 연동을 사용하는 앱도 지원합니다. React Native 0.88 이상이 필요하며, 설치 후 `pod install` 없이 `yarn ios`로 빌드하면 됩니다. Xcode에서 바로 빌드하면 첫 빌드가 `Build again` 오류로 멈출 수 있으며, 이때는 한 번 더 빌드하면 됩니다. 기존 CocoaPods 앱은 아래 명령어로 전환할 수 있습니다.

```shell
npx react-native spm add --deintegrate
```

네이버 iOS SDK는 두 방식 모두 5.x를 사용합니다. 네이버 SDK 6.0.0은 `refreshToken`을 제공하지 않아 `login()`의 응답을 유지할 수 없습니다.

### 5.x에서 6.0.0으로 업그레이드

iOS의 네이버 SDK가 지원이 끝난 `NaverThirdPartyLogin`에서 [`NidThirdPartyLogin`](https://github.com/naver/naveridlogin-sdk-ios-swift)으로 바뀌었습니다. JavaScript 함수와 타입, Android는 그대로입니다.

- iOS 최소 버전이 15.0으로 올라갑니다. React Native 0.75 이하의 기본값은 이보다 낮으므로 앱의 최소 버전을 직접 올려주세요.
- `AppDelegate`나 `SceneDelegate`에서 `NaverThirdPartyLoginConnection`을 사용하고 있다면 [아래](#3-로그인-후-돌아오는-url-핸들링-로직-추가)의 `RNNaverLogin`으로 바꿔주세요. Expo config plugin을 사용하는 앱은 `npx expo prebuild`를 다시 실행하면 바뀝니다. 두 파일에 자동으로 바꿀 수 없는 코드가 있으면 경고가 표시됩니다. Bridging Header의 `NaverThirdPartyLogin` import는 직접 지워주세요.
- 이전 SDK가 기기에 저장한 토큰은 이어지지 않습니다. 업데이트 후 `deleteToken`을 사용하려면 다시 로그인해야 합니다.
- `initialize`는 앱을 실행한 뒤 첫 호출의 값만 적용됩니다. 값을 바꾸려면 앱을 다시 시작해야 합니다. `disableNaverAppAuthIOS`는 호출할 때마다 적용됩니다.
- iOS의 오류 메시지가 달라집니다. `CANCELBYUSER`와 `NETWORKERROR`를 제외하면 `UNAUTHORIZEDCLIENT` 같은 코드 대신 새 SDK의 설명이 전달됩니다. 취소 여부는 메시지 대신 `isCancel`로 확인해주세요.
- 네이버 서버의 응답이 없을 때 iOS의 `deleteToken`은 5초가 아니라 시스템의 요청 제한 시간(기본 60초) 뒤에 reject됩니다.

### RN version < `0.60`

- `0.60` 미만의 React Native를 사용중이시라면 [Manual Linking Guide](./README-manual-linking.md)를 참고해주세요.

## Configuration

### `initialize` 함수 호출

다음과 같이 앱의 `index.js`나 로그인이 필요한 시점 전에 초기화 함수를 호출합니다.

```tsx
NaverLogin.initialize({
  appName,
  consumerKey,
  consumerSecret,
  serviceUrlSchemeIOS,
  disableNaverAppAuthIOS: true,
});
```

### 추가 작업 - iOS 🍎

#### 1. Launch Service Queries Schemes 추가

로그인 시에 네이버 앱을 실행시키기 위해 [Launch Services Queries Schemes](https://developer.apple.com/library/archive/documentation/General/Reference/InfoPlistKeyReference/Articles/LaunchServicesKeys.html) 를 등록해주어야 합니다.

`Info.plist` 파일안에 다음과 같은 항목을 추가합니다.

- `naversearchapp`
- `naversearchthirdlogin`

이미 `LSApplicationQueriesSchemes` 가 항목으로 추가되어 있다면, `<array>` 안에 두 가지만 더 추가해주세요.

```xml
<key>LSApplicationQueriesSchemes</key>
<array>
  <string>naversearchapp</string>
  <string>naversearchthirdlogin</string>
</array>
```

![image](https://user-images.githubusercontent.com/33388801/196834997-40ca2368-50e6-45cb-9b68-2cf5307fd792.png)

#### 2. custom URL scheme 추가

네이버 로그인이 완료된 뒤 다시 우리의 앱으로 돌아오기 위해 `URL Scheme`를 `Info.plist` 에 정의해주어야 합니다.

아래 코드들에서 `{{ CUSTOM URL SCHEME }}`는 커스텀하게 정의할 우리 앱에 사용될 URL scheme라고 생각하시면 됩니다.

주의할 점은 다음과 같습니다.

- 네이버 개발자 콘솔에 기입한 `URL Scheme`와 동일해야 합니다.
- `initialize` 함수 호출시에 `serviceUrlSchemeIOS` 로 동일하게 전달해주어야 합니다.

대략 다음과 같이 `Info.plist`에 입력되게 됩니다.

```xml
<key>CFBundleURLTypes</key>
<array>
	<dict>
		<key>CFBundleTypeRole</key>
		<string>Editor</string>
		<key>CFBundleURLName</key>
		<string>naver</string>
		<key>CFBundleURLSchemes</key>
		<array>
			<string>{{ CUSTOM URL SCHEME }}</string>
		</array>
	</dict>
	...
</array>
```
![image](https://user-images.githubusercontent.com/33388801/196835050-3d887f3c-1d07-4be3-a2cf-27ed18a48691.png)

p.s 
Info.plist에 naversearchapp 추가해도 작동이 안된다면 최대개수를 넘은걸 수 있습니다.(최대수 50개)
참조) https://developer.apple.com/documentation/uikit/uiapplication/canopenurl(_:)
<img width="1674" height="422" alt="image" src="https://github.com/user-attachments/assets/b8252109-4e35-46b6-b59a-79b0f1eea651" />

```xml
<array>
    ...
    <string>naversearchapp</string> // 51번째일때에 미작동
</array>
```

#### 3. 로그인 후 돌아오는 URL 핸들링 로직 추가

네이버 로그인이 성공한 후 우리앱으로 다시 돌아와 URL을 처리하기 위해 필요한 과정입니다. 앱에 `SceneDelegate`가 있으면 iOS는 `AppDelegate`가 아닌 `SceneDelegate`로 URL을 전달하므로, 아래에서 앱에 맞는 방법을 선택해주세요. Expo config plugin을 사용하신다면 `prebuild`가 알맞은 위치에 자동으로 추가하고, `urlScheme`을 바꾸면 이전에 추가한 값을 교체합니다. 직접 작성하신 핸들러는 이전 SDK(`NaverThirdPartyLogin`)를 호출하는 코드가 아니면 변경하지 않습니다.

- 다른 URL 핸들링 로직이 없는경우

```objc
#import <RNNaverLogin/RNNaverLogin.h>
...
- (BOOL)application:(UIApplication *)application
            openURL:(NSURL *)url
            options:(NSDictionary<UIApplicationOpenURLOptionsKey,id> *)options {
  return [RNNaverLogin handleOpenUrl:url];
}
```

- 다른 URL 핸들링 로직이 같이 있는 경우

```objc
- (BOOL)application:(UIApplication *)application
            openURL:(NSURL *)url
            options:(NSDictionary<UIApplicationOpenURLOptionsKey,id> *)options {
  // naver
  if ([url.scheme isEqualToString:@"{{ CUSTOM URL SCHEME }}"]) {
    return [RNNaverLogin handleOpenUrl:url];
  }

  // kakao
  if([RNKakaoLogins isKakaoTalkLoginUrl:url]) {
    return [RNKakaoLogins handleOpenUrl: url];
  }
  ...
}
```

- AppDelegate.swift 사용 시

```swift
import RNNaverLogin

func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey : Any] = [:]) -> Bool {
  // naver
  if url.scheme == "{{ CUSTOM URL SCHEME }}" {
    return RNNaverLogin.handleOpen(url)
  }
  return RCTLinkingManager.application(app, open: url, options: options)
}
```

- SceneDelegate.swift 사용 시 (Expo SDK 58 템플릿 포함)

```swift
import RNNaverLogin

// ExpoAppSceneDelegate를 상속한 경우입니다. 직접 만든 SceneDelegate라면 override와 super 호출을 빼주세요.
override func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
  // naver
  if let context = URLContexts.first(where: { $0.url.scheme == "{{ CUSTOM URL SCHEME }}" }) {
    RNNaverLogin.handleOpen(context.url)
    let others = URLContexts.filter { $0 != context }
    if !others.isEmpty { super.scene(scene, openURLContexts: others) }
    return
  }
  super.scene(scene, openURLContexts: URLContexts)
}
```

### 추가 작업 - Android 🤖

#### 1. Proguard

**별도 설정이 필요하지 않습니다.** `minifyEnabled true`로 배포하는 앱에 필요한 규칙은 [android/consumer-rules.pro](./android/consumer-rules.pro)에 있으며, AGP가 앱 빌드에 자동으로 병합합니다. 예전에 직접 추가하신 `com.navercorp.nid` 규칙은 지우셔도 됩니다.

autolinking을 사용하지 않는 등 규칙을 직접 관리해야 한다면 위 파일의 내용을 `proguard-rules.pro`에 복사해주세요. 각 규칙이 필요한 이유는 파일의 주석에 있습니다.

### 추가 작업 - EXPO

1. app.json 파일을 아래와 같이 수정합니다.

```json
{
  "expo": {
    ...
    "plugins": [
      ...,
      [
        "@react-native-seoul/naver-login",
        {
          "urlScheme": "CUSTOM URL SCHEME" // 네이버 url scheme를 적어주세요.
        }
      ]
    ],
    ...
  }
}
```

- Bare workflow의 경우에는 `expo prebuild`를 이용합니다.
- Managed Workflow의 경우에는 EAS Build 이후 `expo start --dev-client`를 이용합니다.

2. (Optional) Android에서 코드 축소·난독화를 켜실 경우, [Expo BuildProperties](https://docs.expo.dev/versions/latest/sdk/build-properties/)의 `enableMinifyInReleaseBuilds`를 사용하세요. 필요한 규칙은 이 라이브러리가 자동으로 추가합니다.

## API

| Func         |         Param          |             Return              | Description                      |
| :----------- | :--------------------: | :-----------------------------: | :------------------------------- |
| initialize   | `NaverLoginInitParams` |             `void`              | 네이버 SDK 초기화                |
| login        |                        |  `Promise<NaverLoginResponse>`  | 로그인                           |
| getProfile   |        `String`        |  `Promise<GetProfileResponse>`  | 프로필 불러오기                  |
| getAgreement |        `String`        | `Promise<GetAgreementResponse>` | 약관 동의 대행 동의여부 불러오기 |
| logout       |                        |         `Promise<void>`         | 로그아웃                         |
| deleteToken  |                        |         `Promise<void>`         | 네이버 계정 연동 해제            |

> iOS에서 `initialize`는 앱을 실행한 뒤 첫 호출의 값만 적용됩니다. `disableNaverAppAuthIOS`는 호출할 때마다 적용됩니다.

> `deleteToken`은 네이버 서버가 연동 해제에 성공했다고 응답한 경우에만 resolve됩니다. `initialize`를 호출하지 않았거나 로그인되어 있지 않은 경우, 서버에 연결하지 못한 경우에는 reject됩니다. 연결에 실패해도 기기에 저장된 토큰은 삭제되므로, 다시 시도하려면 먼저 로그인해야 합니다.

### Type

**NaverLoginInitParams**

```typescript
export interface NaverLoginInitParams {
  consumerKey: string;
  consumerSecret: string;
  appName: string;
  /** (iOS) 네이버앱을 사용하는 인증을 비활성화 한다. (default: false) */
  disableNaverAppAuthIOS?: boolean;
  /** (iOS) */
  serviceUrlSchemeIOS?: string;
}
```

**NaverLoginResponse**

```ts
export interface NaverLoginResponse {
  isSuccess: boolean;
  /** isSuccess가 true일 때 존재합니다. */
  successResponse?: {
    accessToken: string;
    refreshToken: string;
    expiresAtUnixSecondString: string;
    tokenType: string;
  };
  /** isSuccess가 false일 때 존재합니다. */
  failureResponse?: {
    message: string;
    isCancel: boolean;

    /** Android Only */
    lastErrorCodeFromNaverSDK?: string;
    /** Android Only */
    lastErrorDescriptionFromNaverSDK?: string;
  };
}
```

**GetProfileResponse**

```ts
export interface GetProfileResponse {
  resultcode: string;
  message: string;
  response: {
    id: string;
    profile_image: string | null;
    email: string;
    name: string;
    birthday: string | null;
    age: string | null;
    birthyear: number | null;
    gender: string | null;
    mobile: string | null;
    mobile_e164: string | null;
    nickname: string | null;
  };
}
```

**NaverApiError**

`getProfile`과 `getAgreement`는 네이버가 요청을 거절하면 아래 값으로 reject 됩니다.

```ts
export interface NaverApiError {
  timestamp: number;
  /** HTTP 상태 코드 */
  status: number;
  error: string;
  path: string;
  /** 네이버가 응답한 결과 코드 (예: `024` 인증 실패) */
  resultcode?: string;
  /** 네이버가 응답한 에러 메시지 */
  message?: string;
}
```

**GetAgreementResponse**

```ts
export interface GetAgreementResponse {
  result: string;
  accessToken: string;
  agreementInfos: AgreementInfo[];
}

export interface AgreementInfo {
  termCode: string;
  clientId: string;
  agreeDate: string;
}
```

## Usage

- 자세한 예제는 [예제 프로젝트](./example)를 참고해주세요

```tsx
/** Fill your keys */
const consumerKey = '';
const consumerSecret = '';
const appName = 'testapp';

/** This key is setup in iOS. So don't touch it */
const serviceUrlSchemeIOS = 'navertest';

const App = (): ReactElement => {
  useEffect(() => {
    NaverLogin.initialize({
      appName,
      consumerKey,
      consumerSecret,
      serviceUrlSchemeIOS,
      disableNaverAppAuthIOS: true,
    });
  }, []);

  const [success, setSuccessResponse] =
    useState<NaverLoginResponse['successResponse']>();

  const [failure, setFailureResponse] =
    useState<NaverLoginResponse['failureResponse']>();
  const [getProfileRes, setGetProfileRes] = useState<GetProfileResponse>();

  const login = async (): Promise<void> => {
    const { failureResponse, successResponse } = await NaverLogin.login();
    setSuccessResponse(successResponse);
    setFailureResponse(failureResponse);
  };

  const logout = async (): Promise<void> => {
    try {
      await NaverLogin.logout();
      setSuccessResponse(undefined);
      setFailureResponse(undefined);
      setGetProfileRes(undefined);
    } catch (e) {
      console.error(e);
    }
  };

  const getProfile = async (): Promise<void> => {
    try {
      const profileResult = await NaverLogin.getProfile(success!.accessToken);
      setGetProfileRes(profileResult);
    } catch (e) {
      setGetProfileRes(undefined);
    }
  };

  const deleteToken = async (): Promise<void> => {
    try {
      await NaverLogin.deleteToken();
      setSuccessResponse(undefined);
      setFailureResponse(undefined);
      setGetProfileRes(undefined);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <SafeAreaView
      style={{ alignItems: 'center', justifyContent: 'center', flex: 1 }}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, padding: 24 }}
      >
        <Button title={'Login'} onPress={login} />
        <Gap />
        <Button title={'Logout'} onPress={logout} />
        <Gap />
        {success ? (
          <>
            <Button title="Get Profile" onPress={getProfile} />
            <Gap />
          </>
        ) : null}
        {success ? (
          <View>
            <Button title="Delete Token" onPress={deleteToken} />
            <Gap />
            <ResponseJsonText name={'Success'} json={success} />
          </View>
        ) : null}
        <Gap />
        {failure ? <ResponseJsonText name={'Failure'} json={failure} /> : null}
        <Gap />
        {getProfileRes ? (
          <ResponseJsonText name={'GetProfile'} json={getProfileRes} />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
};
```

## Contributing

See the [contributing guide](CONTRIBUTING.md) to learn how to contribute to the repository and the development workflow.

## License

MIT
