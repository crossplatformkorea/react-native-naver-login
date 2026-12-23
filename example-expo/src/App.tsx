import React, { type ReactElement } from 'react';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Intro from './pages/Intro';

const App = (): ReactElement => (
  <SafeAreaProvider>
    <SafeAreaView style={{ flex: 1 }}>
      <Intro />
    </SafeAreaView>
  </SafeAreaProvider>
);

export default App;
