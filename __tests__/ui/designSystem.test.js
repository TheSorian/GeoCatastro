/**
 * Tests del sistema de diseño (fase 1) con React Native Testing Library.
 *
 * Se prueba el contrato de los componentes, no su aspecto pixel a pixel:
 * etiquetas accesibles, estados y callbacks.
 */

import React from 'react';
import { Text } from 'react-native';
import { render, fireEvent, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import Button from '../../src/design/components/Button';
import Chip from '../../src/design/components/Chip';
import Badge from '../../src/design/components/Badge';
import Card from '../../src/design/components/Card';
import Fab from '../../src/design/components/Fab';
import IconButton from '../../src/design/components/IconButton';
import ListRow from '../../src/design/components/ListRow';
import SegmentedControl from '../../src/design/components/SegmentedControl';
import ConfirmDialog from '../../src/design/components/ConfirmDialog';
import EmptyState from '../../src/design/components/EmptyState';
import Toast, { ToastProvider, useToast } from '../../src/design/components/Toast';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(async () => {}),
  notificationAsync: jest.fn(async () => {}),
  selectionAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
  NotificationFeedbackType: { Success: 'success', Error: 'error', Warning: 'warning' },
}));

jest.mock('expo-font', () => ({
  isLoaded: () => true,
  loadAsync: jest.fn(async () => {}),
}));

describe('Button', () => {
  test('llama a onPress al pulsar y expone su etiqueta', () => {
    const onPress = jest.fn();
    render(<Button title="Guardar" onPress={onPress} />);
    fireEvent.press(screen.getByRole('button', { name: /Guardar/ }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('no dispara onPress cuando está deshabilitado', () => {
    const onPress = jest.fn();
    render(<Button title="Guardar" onPress={onPress} disabled />);
    fireEvent.press(screen.getByRole('button', { name: /Guardar/ }));
    expect(onPress).not.toHaveBeenCalled();
  });

  test('en estado loading se anuncia como ocupado y no responde', () => {
    const onPress = jest.fn();
    render(<Button title="Guardando" onPress={onPress} loading />);
    const btn = screen.getByRole('button', { name: /Guardando/ });
    expect(btn.props.accessibilityState?.busy).toBe(true);
    fireEvent.press(btn);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('Chip', () => {
  test('sin onPress es texto, no botón', () => {
    render(<Chip label="Rústica" />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('Rústica')).toBeTruthy();
  });

  test('con onPress se marca como seleccionado y notifica el toque', () => {
    const onPress = jest.fn();
    render(<Chip label="Urbana" onPress={onPress} active />);
    const chip = screen.getByRole('button', { name: 'Urbana' });
    expect(chip.props.accessibilityState?.selected).toBe(true);
    fireEvent.press(chip);
    expect(onPress).toHaveBeenCalled();
  });
});

describe('Badge', () => {
  test('muestra la etiqueta recibida', () => {
    render(<Badge label="Rústico" icon="parcelRustic" tone="success" />);
    expect(screen.getByText('Rústico')).toBeTruthy();
  });
});

/** Insets fijos: sin provider, useSafeAreaInsets lanza error. */
const safeAreaMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const renderWithSafeArea = (ui) =>
  render(<SafeAreaProvider initialMetrics={safeAreaMetrics}>{ui}</SafeAreaProvider>);

describe('SegmentedControl', () => {
  const options = [
    { value: 'distance', label: 'Distancia' },
    { value: 'area', label: 'Área' },
  ];

  test('refleja la opción activa y cambia al pulsar otra', () => {
    const onChange = jest.fn();
    render(<SegmentedControl options={options} value="distance" onChange={onChange} />);
    expect(screen.getByRole('tab', { name: 'Distancia' }).props.accessibilityState?.selected).toBe(
      true
    );
    fireEvent.press(screen.getByRole('tab', { name: 'Área' }));
    expect(onChange).toHaveBeenCalledWith('area');
  });

  test('pulsar la opción ya activa sigue notificando (el control no queda mudo)', () => {
    const onChange = jest.fn();
    render(<SegmentedControl options={options} value="area" onChange={onChange} />);
    fireEvent.press(screen.getByRole('tab', { name: 'Área' }));
    expect(onChange).toHaveBeenCalledWith('area');
  });
});

describe('ConfirmDialog', () => {
  test('ejecuta confirmar y cancelar por separado', () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    renderWithSafeArea(
      <ConfirmDialog
        visible
        title="Borrar"
        message="¿Seguro?"
        confirmLabel="Sí, borrar"
        cancelLabel="No"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );
    expect(screen.getByText('¿Seguro?')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: /Sí, borrar/ }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByRole('button', { name: /No/ }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('EmptyState', () => {
  test('muestra título y descripción', () => {
    render(<EmptyState title="Sin favoritos" description="Guarda una parcela para verla aquí" />);
    expect(screen.getByText('Sin favoritos')).toBeTruthy();
    expect(screen.getByText('Guarda una parcela para verla aquí')).toBeTruthy();
  });
});

describe('Toast', () => {
  function Trigger() {
    const toast = useToast();
    return <Text onPress={() => toast.show('Guardado', 'success')}>disparar</Text>;
  }

  test('muestra el mensaje que pide useToast', () => {
    renderWithSafeArea(
      <ToastProvider>
        <Trigger />
      </ToastProvider>
    );
    fireEvent.press(screen.getByText('disparar'));
    expect(screen.getByText('Guardado')).toBeTruthy();
  });

  test('el componente Toast renderiza el texto', () => {
    renderWithSafeArea(<Toast visible message="Hola" type="info" />);
    expect(screen.getByText('Hola')).toBeTruthy();
  });
});

describe('Seguridad de props nativos en Android Fabric', () => {
  test('Fab siempre pasa booleanos estrictos en accessibilityState aunque active sea null o string', () => {
    const { rerender } = render(
      <Fab icon="measure" active={null} onPress={jest.fn()} accessibilityLabel="Medir" />
    );
    expect(screen.getByRole('button', { name: 'Medir' }).props.accessibilityState).toEqual({
      selected: false,
    });

    rerender(
      <Fab icon="measure" active="distance" onPress={jest.fn()} accessibilityLabel="Medir" />
    );
    expect(screen.getByRole('button', { name: 'Medir' }).props.accessibilityState).toEqual({
      selected: true,
    });
  });

  test('Chip, IconButton y ListRow coaccionan accessibilityState a booleano y no pasan funciones de style a View', () => {
    render(
      <>
        <Chip label="Etiqueta" />
        <Chip label="Filtro" active={null} disabled={null} onPress={jest.fn()} />
        <IconButton icon="settings" active={null} disabled={null} accessibilityLabel="Ajustes" />
        <ListRow title="Solo lectura" />
        <ListRow title="Pulsable" selected={null} onPress={jest.fn()} />
        <Card>
          <Text>Contenido</Text>
        </Card>
      </>
    );

    expect(screen.getByRole('button', { name: 'Filtro' }).props.accessibilityState).toEqual({
      selected: false,
      disabled: false,
    });
    expect(screen.getByRole('button', { name: 'Ajustes' }).props.accessibilityState).toEqual({
      disabled: false,
      selected: false,
    });
    expect(screen.getByRole('button', { name: 'Pulsable' }).props.accessibilityState).toEqual({
      selected: false,
    });
  });
});
