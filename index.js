import { registerRootComponent } from 'expo';
import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';

function BootError({ error }) {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  const message = error?.stack || error?.message || String(error);
  return (
    <View style={{ flex: 1, backgroundColor: '#ffffff', paddingHorizontal: 24, paddingTop: 64 }}>
      <Text style={{ fontSize: 18, fontWeight: '700', color: '#111111', marginBottom: 12 }}>
        GeoCatastro no ha podido arrancar
      </Text>
      <ScrollView>
        <Text selectable style={{ fontSize: 12, lineHeight: 18, color: '#333333' }}>
          {message}
        </Text>
      </ScrollView>
    </View>
  );
}

let reportBootError = () => {};

function installFatalGuard() {
  const utils = global.ErrorUtils;
  if (!utils?.setGlobalHandler) return;
  utils.setGlobalHandler((error) => {
    reportBootError(error);
  });
}

function Root() {
  const [error, setError] = useState(null);

  useEffect(() => {
    reportBootError = (err) => setError(err instanceof Error ? err : new Error(String(err)));
    installFatalGuard();
  }, []);

  if (error) return <BootError error={error} />;

  let AppComponent = null;
  try {
    AppComponent = require('./App').default;
  } catch (err) {
    return <BootError error={err} />;
  }
  return <AppComponent />;
}

installFatalGuard();
registerRootComponent(Root);
