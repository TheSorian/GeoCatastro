/**
 * Tests de la configuración de geocercas. El servicio real depende de
 * APIs nativas, así que se testea lo que sí es lógica propia: el contrato
 * de disponibilidad por plataforma y la persistencia de ajustes.
 */
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('expo-file-system', () => ({
  Directory: jest.fn(() => ({ create: jest.fn(), exists: true, delete: jest.fn() })),
  File: jest.fn(() => ({ uri: 'file:///tmp/x', exists: true, delete: jest.fn() })),
  Paths: { cache: '/tmp', document: '/doc' },
}));

jest.mock('expo-location', () => ({
  GeofencingEventType: { Enter: 1, Exit: 2 },
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  requestBackgroundPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  startGeofencingAsync: jest.fn(async () => {}),
  stopGeofencingAsync: jest.fn(async () => {}),
}));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => {}),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
}));
jest.mock('expo-task-manager', () => ({
  isTaskDefined: () => true,
  defineTask: jest.fn(),
  isTaskRegisteredAsync: async () => false,
}));

const mockStore = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k) => (k in mockStore ? mockStore[k] : null)),
  setItem: jest.fn(async (k, v) => {
    mockStore[k] = v;
  }),
  removeItem: jest.fn(async (k) => {
    delete mockStore[k];
  }),
}));

const {
  getGeofenceAvailability,
  getGeofenceSettings,
  saveGeofenceSettings,
} = require('../src/services/geofencing/geofenceService');

describe('getGeofenceAvailability', () => {
  test('en Android está disponible', () => {
    expect(getGeofenceAvailability()).toEqual({ available: true, reason: '' });
  });
});

describe('ajustes de geocerca', () => {
  test('por defecto están desactivados con radio 150 m', async () => {
    expect(await getGeofenceSettings()).toEqual({ enabled: false, radius: 150, refs: [] });
  });

  test('guarda y recupera el radio y el estado', async () => {
    await saveGeofenceSettings({ enabled: true, radius: 250, refs: ['a'] });
    expect(await getGeofenceSettings()).toEqual({ enabled: true, radius: 250, refs: ['a'] });
  });

  test('normaliza valores inválidos', async () => {
    await saveGeofenceSettings({ enabled: 'sí', radius: 'mucho', refs: null });
    const s = await getGeofenceSettings();
    expect(s.radius).toBe(150);
    expect(s.refs).toEqual([]);
  });
});
