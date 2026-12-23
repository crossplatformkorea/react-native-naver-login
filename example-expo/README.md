# example-expo

Expo config plugin으로 `@react-native-seoul/naver-login`을 사용하는 예제 앱입니다. 저장소 루트에서 실행합니다.

```sh
yarn
yarn build                   # config plugin 빌드
yarn example-expo prebuild   # ios, android 폴더 생성
yarn example-expo ios        # 또는 yarn example-expo android
```

로그인하려면 `src/pages/Intro.tsx`에 네이버 개발자 센터에서 발급받은 `consumerKey`와 `consumerSecret`을 입력해주세요. 화면 코드(`src`)는 [example](../example)과 같습니다.

`ios`와 `android` 폴더는 `app.json`에서 생성되므로 저장소에 포함하지 않습니다. 네이티브 모듈을 사용하기 때문에 Expo Go에서는 실행할 수 없습니다.
