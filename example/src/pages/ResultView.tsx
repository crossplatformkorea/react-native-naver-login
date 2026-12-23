import React, { type ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';

export type Result = {
  /** The call the result is from. */
  name: string;
  text: string;
  isError: boolean;
};

const ResultView = ({ name, text, isError }: Result): ReactElement => (
  <View style={[styles.container, isError && styles.error]}>
    <Text style={styles.name}>{`${name}: ${isError ? '실패' : '성공'}`}</Text>
    <Text selectable style={styles.text}>
      {text}
    </Text>
  </View>
);

export default ResultView;

const styles = StyleSheet.create({
  container: {
    padding: 12,
    borderRadius: 16,
    backgroundColor: '#242c3d',
  },
  error: { backgroundColor: '#7a1f1f' },
  name: { fontSize: 20, fontWeight: 'bold', color: 'white' },
  text: { color: 'white', fontSize: 13, lineHeight: 20 },
});
