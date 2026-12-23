import NaverLogin, {
  type NaverLoginResponse,
} from '@react-native-seoul/naver-login';
import React, { type ReactElement, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import ResultView, { type Result } from './ResultView';

/** Fill your keys */
const consumerKey: string = '';
const consumerSecret: string = '';
const appName = 'testapp';

/** This key is setup in iOS. So don't touch it */
const serviceUrlScheme = 'navertest';

const toText = (value: unknown): string => {
  if (value === undefined) {
    return '완료';
  }

  // The API calls reject with a plain object, which `String` can not print.
  return value instanceof Error
    ? String(value)
    : (JSON.stringify(value, null, 2) ?? String(value));
};

const Intro = (): ReactElement => {
  const [result, setResult] = useState<Result>();
  const [token, setToken] = useState<NaverLoginResponse['successResponse']>();

  useEffect(() => {
    NaverLogin.initialize({
      appName,
      consumerKey,
      consumerSecret,
      serviceUrlSchemeIOS: serviceUrlScheme,
      disableNaverAppAuthIOS: true,
    });
  }, []);

  /** Shows what the call resolves with, or the error it rejects with. */
  const show = async (
    name: string,
    call: () => Promise<unknown>
  ): Promise<void> => {
    setResult(undefined);

    try {
      setResult({ name, text: toText(await call()), isError: false });
    } catch (e) {
      setResult({ name, text: toText(e), isError: true });
    }
  };

  const login = async (): Promise<NaverLoginResponse['successResponse']> => {
    // A login that fails resolves too, with `isSuccess: false`.
    const { failureResponse, successResponse } = await NaverLogin.login();
    setToken(successResponse);

    if (!successResponse) {
      throw failureResponse;
    }

    return successResponse;
  };

  const logout = async (): Promise<void> => {
    await NaverLogin.logout();
    setToken(undefined);
  };

  const deleteToken = async (): Promise<void> => {
    await NaverLogin.deleteToken();
    setToken(undefined);
  };

  // Without a login this is an empty token, and Naver answers with an error.
  const getProfile = () => NaverLogin.getProfile(token?.accessToken ?? '');

  const calls = { login, getProfile, deleteToken, logout };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {consumerKey && consumerSecret ? null : (
        // Without them the library reports that it is not initialized.
        <Text>
          src/pages/Intro.tsx에 consumerKey와 consumerSecret을 입력해주세요.
        </Text>
      )}
      {Object.entries(calls).map(([name, call]) => (
        <Pressable
          key={name}
          accessibilityRole="button"
          style={styles.button}
          onPress={() => show(name, call)}
        >
          <Text style={styles.text}>{name}</Text>
        </Pressable>
      ))}
      {result ? <ResultView {...result} /> : null}
    </ScrollView>
  );
};

export default Intro;

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 24, gap: 16 },
  button: {
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: '#03c75a',
    padding: 14,
  },
  text: { color: 'white', fontSize: 16, fontWeight: 'bold' },
});
