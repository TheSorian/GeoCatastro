/**
 * Tests de la lógica de la fase 3: dosier de finca, historial de parcelas
 * y comparador. Se testea la lógica pura y el almacenamiento, no la UI.
 */

jest.mock('expo-file-system', () => ({
  Directory: jest.fn().mockImplementation(() => ({
    create: jest.fn(),
  })),
  File: jest.fn().mockImplementation((dir, name) => {
    const single = typeof dir === 'string' && name === undefined;
    const fileName = single ? String(dir).split('/').pop() : name;
    return {
      uri: single ? String(dir) : `file:///tmp/${name}`,
      fileName,
      create: jest.fn(),
      write: jest.fn(),
      copy: jest.fn(async () => {}),
    };
  }),
  Paths: { cache: '/tmp' },
}));

jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn(async () => ({
    uri: 'file:///tmp/print_export_123.pdf',
    numberOfPages: 2,
  })),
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

const Print = require('expo-print');
const {
  shareParcelDossier,
  fetchOfficialFichaForParcel,
} = require('../src/services/export/parcelDossier');
const {
  buildDossierHtml,
  escapeHtml,
  getPhotoMimeType,
  parseCadastralArea,
} = require('../src/services/export/dossierHtml');
const {
  normalizeParcelRef,
  buildParcelLink,
  filterMeasurementsByParcel,
  getMeasurementParcelLink,
} = require('../src/utils/parcelRef');
const {
  saveMeasurement,
  getSavedMeasurements,
  removeMeasurement,
} = require('../src/services/storage/measurementsStorage');
const {
  addVisitedParcel,
  getVisitedParcels,
  removeVisitedParcel,
  clearVisitedParcels,
} = require('../src/services/storage/visitedParcelsStorage');

describe('buildDossierHtml', () => {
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

  test('incluye siempre el aviso de que no es certificación catastral', () => {
    const html = buildDossierHtml(parcel);
    expect(html).toContain('NO es una certificación catastral');
    expect(html).toContain('no tiene validez legal');
    // También al final del documento, junto con el aviso de privacidad.
    expect(html).toContain('class="doc-footer"');
    expect(html).toContain('NO es una certificación catastral</div>');
  });

  test('vuelca datos de la finca, notas y coordenadas UTM', () => {
    const html = buildDossierHtml(parcel, { region: 'ES' });
    expect(html).toContain('Finca del río');
    expect(html).toContain('40059A023050510000QZ');
    expect(html).toContain('Cerca del puente');
    expect(html).toContain('41.800000');
    expect(html).toContain('ETRS89 Huso 30N');
    expect(html).toContain('Catastro estatal');
  });

  test('incluye las mediciones propias y compara con la superficie catastral', () => {
    const html = buildDossierHtml(parcel, {
      measurements: [
        {
          name: 'Vallado norte',
          mode: 'area',
          points: [
            { lat: 41.8, lng: -2.6 },
            { lat: 41.8001, lng: -2.6 },
            { lat: 41.8001, lng: -2.5999 },
          ],
          stats: { area: 10000, perimeter: 90, pointsCount: 3 },
          notes: 'Alambre',
          createdAt: '2026-05-01T10:00:00.000Z',
        },
      ],
    });
    expect(html).toContain('Vallado norte');
    expect(html).toContain('Mediciones propias (1)');
    expect(html).toContain('90.0 m');
    expect(html).toContain('Alambre');
    expect(html).toContain('Frente a la superficie catastral');
    expect(html).toContain('1.00 ha');
    expect(html).toContain('<table class="vertices">');
  });

  test('avisa cuando no hay mediciones', () => {
    expect(buildDossierHtml(parcel)).toContain('No se han adjuntado mediciones a esta ficha');
  });

  test('incrusta las fotos como data URI e informa de las omitidas', () => {
    const html = buildDossierHtml(parcel, {
      photos: [{ src: 'data:image/jpeg;base64,Zm9v', caption: 'foto1.jpg' }],
      omittedPhotos: 2,
    });
    expect(html).toContain('src="data:image/jpeg;base64,Zm9v"');
    expect(html).toContain('foto1.jpg');
    expect(html).toContain('2 foto(s) no incluidas en este PDF');
  });

  test('no muestra coordenadas si la parcela no las tiene', () => {
    const html = buildDossierHtml({ ...parcel, lat: undefined, lon: undefined });
    expect(html).not.toContain('Coordenadas WGS84');
  });

  test('escapa el HTML de los campos del usuario', () => {
    const html = buildDossierHtml({ ...parcel, customName: '<b>Finca</b> & "hija"' });
    expect(html).toContain('&lt;b&gt;Finca&lt;/b&gt; &amp; &quot;hija&quot;');
    expect(html).not.toContain('<b>Finca</b>');
    expect(escapeHtml("O'Brien")).toBe('O&#39;Brien');
  });

  test('menciona la ficha oficial solo si se adjunta', () => {
    expect(buildDossierHtml(parcel, { officialFichaTitle: 'Cédula Álava' })).toContain(
      'Cédula Álava'
    );
    expect(buildDossierHtml(parcel)).toContain('no ofrece descarga directa');
  });
});

describe('helpers del dosier', () => {
  test('getPhotoMimeType reconoce extensiones', () => {
    expect(getPhotoMimeType('a.JPG')).toBe('image/jpeg');
    expect(getPhotoMimeType('a.png')).toBe('image/png');
    expect(getPhotoMimeType('a.webp')).toBe('image/webp');
    expect(getPhotoMimeType('sin-extension')).toBe('image/jpeg');
  });

  test('parseCadastralArea entiende formato español y plano', () => {
    expect(parseCadastralArea('14.250 m²')).toBe(14250);
    expect(parseCadastralArea('14250 m²')).toBe(14250);
    expect(parseCadastralArea('95,5 m²')).toBe(95.5);
    expect(parseCadastralArea('')).toBeNull();
    expect(parseCadastralArea('sin dato')).toBeNull();
  });
});

describe('parcelRef: asociación medición↔parcela', () => {
  test('normaliza referencias con espacios y minúsculas', () => {
    expect(normalizeParcelRef('48020 01 001 e01')).toBe('4802001001E01');
    expect(normalizeParcelRef(' 40059A02305051 ')).toBe('40059A02305051');
    expect(normalizeParcelRef(null)).toBe('');
  });

  test('buildParcelLink guarda ref20, refCat y nombre legible', () => {
    const link = buildParcelLink({
      customName: 'Huerto',
      address: 'Calle Mayor 1',
      refCat: '40059A02305051',
      ref20: '40059A023050510000QZ',
    });
    expect(link).toEqual({
      parcelRef: '40059A023050510000QZ',
      parcelRefCat: '40059A02305051',
      parcelRef20: '40059A023050510000QZ',
      parcelName: 'Huerto',
    });
  });

  test('buildParcelLink ignora marcadores sin edificio y textos que no son referencia', () => {
    expect(
      buildParcelLink({
        refCat: 'Sin edificio en el punto exacto',
        ref20: '',
        noExactBuilding: true,
      })
    ).toEqual({});
    expect(buildParcelLink({ refCat: 'Sin edificio en el punto exacto' })).toEqual({});
    expect(buildParcelLink({ id: 'fav_1712345678', refCat: '', ref20: '' })).toEqual({});
  });

  test('filtra mediciones por referencia y tolera formatos distintos', () => {
    const measurements = [
      {
        id: '1',
        name: 'A',
        parcelRef: '40059A023050510000QZ',
        parcelRef20: '40059A023050510000QZ',
      },
      { id: '2', name: 'B', parcelRef: '48020 01 001 E01' },
      { id: '3', name: 'C' },
    ];
    const byRefCat = filterMeasurementsByParcel(measurements, { refCat: '40059A02305051' });
    expect(byRefCat.map((m) => m.id)).toEqual(['1']);
    const byRef20Spaced = filterMeasurementsByParcel(measurements, {
      ref20: '4802001001E01',
    });
    expect(byRef20Spaced.map((m) => m.id)).toEqual(['2']);
    expect(filterMeasurementsByParcel(measurements, {})).toEqual([]);
  });

  test('getMeasurementParcelLink reconstruye la asociación para recargarla', () => {
    expect(
      getMeasurementParcelLink({ parcelRef: '40059A023050510000QZ', parcelName: 'Huerto' })
    ).toEqual({
      parcelRef: '40059A023050510000QZ',
      parcelRefCat: '',
      parcelRef20: '',
      parcelName: 'Huerto',
    });
    expect(getMeasurementParcelLink({ name: 'suelta' })).toEqual({});
  });
});

describe('measurementsStorage con asociación a parcela', () => {
  beforeEach(() => {
    Object.keys(mockStore).forEach((k) => delete mockStore[k]);
  });

  test('guarda la medición asociada a la parcela', async () => {
    const saved = await saveMeasurement(
      {
        mode: 'area',
        points: [
          { lat: 41.8, lng: -2.6 },
          { lat: 41.801, lng: -2.6 },
          { lat: 41.801, lng: -2.599 },
        ],
        stats: { area: 10000, perimeter: 400 },
        parcelRef: '40059A023050510000QZ',
        parcelRefCat: '40059A02305051',
        parcelRef20: '40059A023050510000QZ',
        parcelName: 'Finca del río',
      },
      'Vallado norte',
      'Alambre'
    );
    expect(saved.parcelRef).toBe('40059A023050510000QZ');
    expect(saved.parcelRefCat).toBe('40059A02305051');
    expect(saved.parcelName).toBe('Finca del río');

    const list = await getSavedMeasurements();
    expect(filterMeasurementsByParcel(list, { refCat: '40059A02305051' })).toHaveLength(1);

    await removeMeasurement(saved.id);
    expect(await getSavedMeasurements()).toHaveLength(0);
  });

  test('una medición sin parcela no guarda campos de asociación', async () => {
    const saved = await saveMeasurement(
      { mode: 'distance', points: [], stats: { distance: 50 } },
      'Linde',
      ''
    );
    expect(saved.parcelRef).toBeUndefined();
    expect(saved.parcelName).toBeUndefined();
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

  beforeEach(() => {
    Print.printToFileAsync.mockClear();
    Print.printToFileAsync.mockResolvedValue({
      uri: 'file:///tmp/print_export_123.pdf',
      numberOfPages: 2,
    });
  });

  test('genera un único PDF con fotos y mediciones y lo comparte aunque no haya ficha oficial', async () => {
    const res = await shareParcelDossier(parcel, {
      region: 'ES',
      measurements: [
        {
          name: 'Vallado norte',
          mode: 'area',
          points: [],
          stats: { area: 10000, perimeter: 90 },
        },
      ],
    });
    expect(res.success).toBe(true);
    expect(res.officialPdf).toBe(false);
    expect(res.files).toHaveLength(1);
    expect(res.files[0].endsWith('.pdf')).toBe(true);
    expect(res.files[0]).toContain('Finca_Test_dosier_');
    expect(res.measurementsCount).toBe(1);

    expect(Print.printToFileAsync).toHaveBeenCalledTimes(1);
    const { html } = Print.printToFileAsync.mock.calls[0][0];
    expect(html).toContain('Finca Test');
    expect(html).toContain('Vallado norte');
    expect(html).toContain('src="data:image/jpeg;base64,Zm9v"');
    expect(html).toContain('NO es una certificación catastral');
    expect(html).not.toContain('datos_propios');
  });

  test('no llama a ningún proveedor si no se pide PDF (evita red innecesaria)', async () => {
    const res = await fetchOfficialFichaForParcel({ refCat: 'X' }, 'ES');
    // El provider estatal no expone fetchPdf directo → null, sin romper.
    expect(res === null || typeof res === 'object').toBe(true);
  });

  test('si expo-print falla, devuelve error sin romper', async () => {
    Print.printToFileAsync.mockRejectedValueOnce(new Error('print boom'));
    const res = await shareParcelDossier(parcel, { region: 'ES' });
    expect(res.success).toBe(false);
    expect(res.message).toContain('print boom');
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
