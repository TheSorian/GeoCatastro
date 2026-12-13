import React from 'react';
import { render, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import OnboardingOverlay from '../../src/components/Onboarding/OnboardingOverlay';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(async () => {}),
  notificationAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success' },
}));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const renderThemed = (ui) =>
  render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

describe('OnboardingOverlay', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  test('aparece la primera vez y avanza entre tarjetas', async () => {
    renderThemed(<OnboardingOverlay />);
    expect(await screen.findByText('Busca cualquier finca')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: /Siguiente/ }));
    expect(screen.getByText('Mide y guarda')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: /Siguiente/ }));
    expect(screen.getByText('Dosier y ficha oficial')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Empezar/ })).toBeTruthy();
  });

  test('al terminar guarda el flag y desaparece', async () => {
    renderThemed(<OnboardingOverlay />);
    await screen.findByText('Busca cualquier finca');
    fireEvent.press(screen.getByRole('button', { name: /Saltar/ }));
    await waitFor(() => expect(screen.queryByTestId('onboarding-overlay')).toBeNull());
    expect(await AsyncStorage.getItem('@catastro_onboarding_v1')).toBe('done');
  });

  test('no vuelve a mostrarse si ya se completó', async () => {
    await AsyncStorage.setItem('@catastro_onboarding_v1', 'done');
    renderThemed(<OnboardingOverlay />);
    await waitFor(() => expect(screen.queryByTestId('onboarding-overlay')).toBeNull());
  });
});
