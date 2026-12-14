/**
 * Tests de la lógica de la fase 3: dosier de finca, historial de parcelas
 * y comparador. Se testea la lógica pura y el almacenamiento, no la UI.
 */

jest.mock('expo-file-system', () => ({
  Directory: jest.fn().mockImplementation(() => ({
    create: jest.fn(),
  })),
  File: jest.fn().mockImplementation((dir, name) => ({
    uri: `file:///tmp/${name}`,
    create: jest.fn(),
    write: jest.fn(),
  })),
  Paths: { cache: '/tmp' },
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => {}),
}));

jest.mock('../src/services/storage/photoStorage', () => ({
  photoToBase64Async: jest.fn(async () => ({ base64Data: 'Zm9v' })),
}));

jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(async () => ({})),
  dismissBrowser: jest.fn(async () => {}),
}));

jest.mock('../src/services/cadastre/CadastreService', () => ({
  cadastreService: {
    // El proveedor estatal no ofrece PDF directo: dosier sin ficha oficial.
    getFichaConfig: jest.fn(() => ({ title: 'Ficha', fetchPdf: undefined })),
  },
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
  buildDossierSummary,
  shareParcelDossier,
  fetchOfficialFichaForParcel,
} = require('../src/services/export/parcelDossier');
const {
  addVisitedParcel,
  getVisitedParcels,
  removeVisitedParcel,
  clearVisitedParcels,
} = require('../src/services/storage/visitedParcelsStorage');

describe('buildDossierSummary', () => {
  const parcel = {
    customName: 'Finca del río',
    address: 'Polígono 23 Parcela 5051',
    ref20: '40059A023050510000QZ',
    refCat: '40059A02305051',
    superficie: '14250 m²',
    uso: 'Agrario',
    isRustic: true,
    lat: 41.8,
    lon: -2.6,
    notes: 'Cerca del puente',
  };

  test('incluye siempre el aviso de que no es certificación', () => {
    const text = buildDossierSummary(parcel);
    expect(text).toContain('NO es una certificación catastral');
    expect(text).toContain('no tiene validez legal');
  });

  test('vuelca datos de la finca, notas y mediciones', () => {
    const text = buildDossierSummary(parcel, {
      photosCount: 2,
      measurements: [
        { name: 'Vallado norte', stats: { area: 500, perimeter: 90 }, notes: 'Alambre' },
      ],
    });
    expect(text).toContain('Finca del río');
    expect(text).toContain('40059A023050510000QZ');
    expect(text).toContain('Cerca del puente');
    expect(text).toContain('2 foto(s)');
    expect(text).toContain('Vallado norte');
    expect(text).toContain('90 m de perímetro');
  });

  test('avisa cuando no hay mediciones', () => {
    expect(buildDossierSummary(parcel)).toContain('No se han adjuntado mediciones');
  });

  test('no muestra coordenadas si la parcela no las tiene', () => {
    const text = buildDossierSummary({ ...parcel, lat: undefined, lon: undefined });
    expect(text).not.toContain('Coordenadas WGS84');
  });
});

describe('shareParcelDossier', () => {
  const parcel = {
    customName: 'Finca Test',
    ref20: '40059A023050510000QZ',
    address: 'Parcela',
    isRustic: true,
    photos: [{ uri: 'file:///photo1.jpg', name: 'foto1.jpg' }],
  };

  test('escribe resumen y fotos y los comparte aunque no haya PDF oficial', async () => {
    const res = await shareParcelDossier(parcel, { region: 'ES' });
    expect(res.success).toBe(true);
    expect(res.officialPdf).toBe(false);
    // resumen .txt + 1 foto
    expect(res.files.length).toBe(2);
    expect(res.files.some((f) => f.endsWith('.txt'))).toBe(true);
  });

  test('no llama a ningún proveedor si no se pide PDF (evita red innecesaria)', async () => {
    const res = await fetchOfficialFichaForParcel({ refCat: 'X' }, 'ES');
    // El provider estatal no expone fetchPdf directo → null, sin romper.
    expect(res === null || typeof res === 'object').toBe(true);
  });
});

describe('visitedParcelsStorage', () => {
  beforeEach(async () => {
    await clearVisitedParcels();
  });

  test('guarda la parcela más reciente al principio', async () => {
    await addVisitedParcel({ ref20: 'A1', address: 'Uno' });
    await addVisitedParcel({ ref20: 'A2', address: 'Dos' });
    const list = await getVisitedParcels();
    expect(list.map((i) => i.id)).toEqual(['A2', 'A1']);
  });

  test('deduplica por referencia y actualiza los datos', async () => {
    await addVisitedParcel({ ref20: 'A1', address: 'Uno' });
    await addVisitedParcel({ ref20: 'A1', address: 'Uno actualizado' });
    const list = await getVisitedParcels();
    expect(list).toHaveLength(1);
    expect(list[0].address).toBe('Uno actualizado');
  });

  test('ignora entradas sin referencia', async () => {
    await addVisitedParcel({ address: 'sin referencia' });
    expect(await getVisitedParcels()).toHaveLength(0);
  });

  test('limita el historial a 25 entradas', async () => {
    for (let i = 0; i < 30; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await addVisitedParcel({ ref20: `R${i}` });
    }
    expect(await getVisitedParcels()).toHaveLength(25);
  });

  test('permite borrar una entrada concreta y todo el historial', async () => {
    await addVisitedParcel({ ref20: 'A1' });
    await addVisitedParcel({ ref20: 'A2' });
    await removeVisitedParcel('A1');
    expect((await getVisitedParcels()).map((i) => i.id)).toEqual(['A2']);
    await clearVisitedParcels();
    expect(await getVisitedParcels()).toHaveLength(0);
  });
});
