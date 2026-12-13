import { registerRootComponent } from 'expo';
import React, { useEffect } from 'react';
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

let Root = BootError;
let bootError = null;
try {
  Root = require('./App').default;
} catch (error) {
  bootError = error;
  Root = function FailedBoot() {
    return <BootError error={bootError} />;
  };
}

registerRootComponent(Root);
