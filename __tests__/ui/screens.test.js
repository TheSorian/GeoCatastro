/**
 * Tests de humo de las pantallas migradas.
 *
 * No prueban el aspecto: comprueban que cada modal renderiza sin lanzar,
 * que muestra su contenido y que responde al cierre. Es la red de
 * seguridad contra roturas de contrato entre App.js y los componentes
 * tras la migración al sistema de diseño.
 */

import React from 'react';
import { render, fireEvent, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import SettingsModal from '../../src/components/Modals/SettingsModal';
import SaveMeasurementModal from '../../src/components/Modals/SaveMeasurementModal';
import DniModal from '../../src/components/Modals/DniModal';
import SavedMeasurementsModal from '../../src/components/Modals/SavedMeasurementsModal';
import EmptyState from '../../src/design/components/EmptyState';
import Button from '../../src/design/components/Button';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(async () => {}),
  notificationAsync: jest.fn(async () => {}),
  selectionAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
  NotificationFeedbackType: { Success: 'success', Error: 'error', Warning: 'warning' },
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => {}),
  removeItem: jest.fn(async () => {}),
}));

jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(async () => ({ canceled: true, assets: [] })),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => {}),
}));

jest.mock('expo-file-system', () => ({
  Directory: jest.fn(() => ({ create: jest.fn() })),
  File: jest.fn((dir, name) => ({
    uri: `file:///tmp/${name}`,
    create: jest.fn(),
    write: jest.fn(),
  })),
  Paths: { cache: '/tmp' },
}));

const safeAreaMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const renderThemed = (ui) =>
  render(<SafeAreaProvider initialMetrics={safeAreaMetrics}>{ui}</SafeAreaProvider>);

describe('SettingsModal', () => {
  const baseProps = {
    visible: true,
    onClose: jest.fn(),
    savedDni: '',
    onSaveDni: jest.fn(),
    onClearDni: jest.fn(),
    showFavoritesOnMap: false,
    onToggleFavoritesOnMap: jest.fn(),
    appVersion: '4.0.0',
  };

  test('renderiza y muestra la versión de la app', () => {
    renderThemed(<SettingsModal {...baseProps} />);
    expect(screen.getByText('Ajustes')).toBeTruthy();
    expect(screen.getAllByText(/4\.0\.0/).length).toBeGreaterThan(0);
  });

  test('permite cerrar desde el pie de la hoja', () => {
    // La X y el fondo cierran tras la animación (no corre en Jest);
    // el botón del pie llama a onClose directamente.
    const onClose = jest.fn();
    renderThemed(<SettingsModal {...baseProps} onClose={onClose} />);
    const closeButtons = screen.getAllByRole('button', { name: 'Cerrar' });
    fireEvent.press(closeButtons[closeButtons.length - 1]);
    expect(onClose).toHaveBeenCalled();
  });
});

describe('SaveMeasurementModal', () => {
  const measurementData = {
    mode: 'area',
    stats: { area: 5000, perimeter: 300, pointsCount: 4 },
    points: [],
  };

  test('propone un nombre por defecto a partir de la medición', () => {
    renderThemed(
      <SaveMeasurementModal
        visible
        onClose={jest.fn()}
        measurementData={measurementData}
        onSave={jest.fn()}
      />
    );
    expect(screen.getByDisplayValue(/Polígono/)).toBeTruthy();
  });

  test('guarda con el nombre editado', () => {
    const onSave = jest.fn();
    renderThemed(
      <SaveMeasurementModal
        visible
        onClose={jest.fn()}
        measurementData={measurementData}
        onSave={onSave}
      />
    );
    fireEvent.changeText(screen.getByLabelText('Nombre de la medición'), 'Huerto norte');
    fireEvent.press(screen.getByRole('button', { name: /Guardar/ }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ name: 'Huerto norte' }));
  });

  test('muestra el resumen de superficie y perímetro', () => {
    renderThemed(
      <SaveMeasurementModal
        visible
        onClose={jest.fn()}
        measurementData={measurementData}
        onSave={jest.fn()}
      />
    );
    // formatArea: 5000 m² no llega a hectárea. El separador de miles
    // depende del ICU del entorno (Hermes usa «.», Node pequeño no), así
    // que se comprueba el número sin atarse al separador.
    expect(screen.getByText(/5[.,]?000 m²/)).toBeTruthy();
    expect(screen.getByText(/4 vértices/)).toBeTruthy();
  });

  test('muestra la parcela a la que se asociará la medición', () => {
    renderThemed(
      <SaveMeasurementModal
        visible
        onClose={jest.fn()}
        measurementData={{
          ...measurementData,
          linkedParcel: {
            parcelRef: '40059A023050510000QZ',
            parcelName: 'Finca del río',
          },
        }}
        onSave={jest.fn()}
      />
    );
    expect(screen.getByText(/Se asociará a: Finca del río/)).toBeTruthy();
    expect(screen.getByText(/dosier de esa parcela/)).toBeTruthy();
  });

  test('sin parcela asociada no muestra el aviso de asociación', () => {
    renderThemed(
      <SaveMeasurementModal
        visible
        onClose={jest.fn()}
        measurementData={measurementData}
        onSave={jest.fn()}
      />
    );
    expect(screen.queryByText(/Se asociará a/)).toBeNull();
  });
});

describe('DniModal', () => {
  test('no permite guardar con el campo vacío', () => {
    const onSaveDni = jest.fn();
    renderThemed(
      <DniModal
        visible
        onClose={jest.fn()}
        dniInput=""
        setDniInput={jest.fn()}
        onSaveDni={onSaveDni}
      />
    );
    fireEvent.press(screen.getByRole('button', { name: /Guardar y abrir/ }));
    expect(onSaveDni).not.toHaveBeenCalled();
  });

  test('guarda el DNI introducido', () => {
    const onSaveDni = jest.fn();
    renderThemed(
      <DniModal
        visible
        onClose={jest.fn()}
        dniInput="12345678Z"
        setDniInput={jest.fn()}
        onSaveDni={onSaveDni}
      />
    );
    fireEvent.press(screen.getByRole('button', { name: /Guardar y abrir/ }));
    expect(onSaveDni).toHaveBeenCalledWith('12345678Z');
  });
});

describe('SavedMeasurementsModal', () => {
  test('muestra el estado vacío cuando no hay mediciones', async () => {
    renderThemed(
      <SavedMeasurementsModal visible onClose={jest.fn()} onLoadMeasurement={jest.fn()} />
    );
    expect(await screen.findByText('No hay mediciones guardadas')).toBeTruthy();
  });
});

describe('EmptyState', () => {
  test('muestra la acción cuando se le pasa', () => {
    const onPress = jest.fn();
    render(
      <EmptyState
        title="Sin favoritos"
        description="Aún no has guardado nada"
        action={<Button title="Buscar parcela" onPress={onPress} />}
      />
    );
    fireEvent.press(screen.getByRole('button', { name: /Buscar parcela/ }));
    expect(onPress).toHaveBeenCalled();
  });
});
