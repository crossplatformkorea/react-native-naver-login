# example

`@react-native-seoul/naver-login`의 예제 앱입니다. 저장소 루트에서 실행합니다.

```sh
yarn
yarn example pod     # iOS, Ruby 3.1 이상
yarn example start
yarn example ios     # 또는 yarn example android
```

로그인하려면 `src/pages/Intro.tsx`에 네이버 개발자 센터에서 발급받은 `consumerKey`와 `consumerSecret`을 입력해주세요.

React Native 템플릿과 다른 부분은 다음과 같습니다.

- `metro.config.js`, `tsconfig.json` — 상위 폴더의 라이브러리를 소스 그대로 사용하기 위한 설정
- `Info.plist`, `SceneDelegate.swift` — URL Scheme(`navertest`), 네이버에서 돌아오는 URL 처리
- iOS는 Swift Package Manager 대신 CocoaPods를 사용합니다. 예제가 상위 폴더의 라이브러리를 링크로 사용하는데, React Native의 SwiftPM 도구는 이 링크를 끝없이 따라갑니다. SwiftPM 빌드는 CI가 패키징한 라이브러리로 확인합니다.
