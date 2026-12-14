jest.mock('react-native', () => ({ Alert: { alert: jest.fn() } }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => {}),
  removeItem: jest.fn(async () => {}),
}));

const mockFileInstances = [];
jest.mock('expo-file-system', () => {
  class MockFile {
    constructor(dirOrUri, name) {
      this.uri = name ? `${dirOrUri}${name}` : dirOrUri;
      this.exists = true;
      this.written = null;
      mockFileInstances.push(this);
    }
    create() {}
    write(content) {
      this.written = content;
    }
  }
  return {
    File: MockFile,
    Directory: jest.fn(),
    Paths: { cache: 'file:///cache/', document: 'file:///docs/' },
  };
});

import { StateProvider } from '../src/services/cadastre/providers/StateProvider';
import { AlavaProvider, parseAlavaRef } from '../src/services/cadastre/providers/AlavaProvider';
import { NavarraProvider } from '../src/services/cadastre/providers/NavarraProvider';
import { BizkaiaProvider } from '../src/services/cadastre/providers/BizkaiaProvider';
import { GipuzkoaProvider } from '../src/services/cadastre/providers/GipuzkoaProvider';

describe('Cadastre providers parsers & direct ficha config', () => {
  beforeEach(() => {
    global.fetch = jest.fn();
    mockFileInstances.length = 0;
  });

  test('StateProvider parses <lrcdnp> multi-unit building XML and extracts surface/use', async () => {
    const xml = `
      <consulta_dnp>
        <control><cudnp>2</cudnp></control>
        <lrcdnp>
          <rcdnp>
            <rc><pc1>1234567</pc1><pc2>VK4713F</pc2><car>0001</car><cc1>A</cc1><cc2>B</cc2></rc>
            <dt>
              <loine><cp>28</cp><cm>79</cm></loine><cmc>900</cmc><nm>MADRID</nm><np>MADRID</np>
              <locs><lous><lourb><dp>28001</dp><dir><tv>CL</tv><nv>ALCALA</nv><pnp>10</pnp></dir><loint><es>1</es><pt>01</pt><pu>A</pu></loint></lourb></lous></locs>
            </dt>
            <debi><luso>Vivienda</luso><sfc>95</sfc></debi>
          </rcdnp>
          <rcdnp>
            <rc><pc1>1234567</pc1><pc2>VK4713F</pc2><car>0002</car><cc1>C</cc1><cc2>D</cc2></rc>
            <dt>
              <loine><cp>28</cp><cm>79</cm></loine><cmc>900</cmc><nm>MADRID</nm><np>MADRID</np>
              <locs><lous><lourb><dp>28001</dp><dir><tv>CL</tv><nv>ALCALA</nv><pnp>10</pnp></dir><loint><es>1</es><pt>02</pt><pu>B</pu></loint></lourb></lous></locs>
            </dt>
            <debi><luso>Vivienda</luso><sfc>110</sfc></debi>
          </rcdnp>
        </lrcdnp>
      </consulta_dnp>
    `;
    global.fetch.mockResolvedValueOnce({ text: async () => xml });

    const provider = new StateProvider();
    const res = await provider.fetchFullParcelDetails('1234567VK4713F', 40.41, -3.7);
    expect(res.parcelDetails.count).toBe(2);
    expect(res.parcelDetails.superficie).toBe('95 m²');
    expect(res.parcelDetails.uso).toBe('Vivienda');
    expect(res.subparcels).toHaveLength(2);
    expect(res.subparcels[0].ref20).toBe('1234567VK4713F0001AB');
    expect(res.subparcels[0].interior).toContain('95 m²');
  });

  test('StateProvider parses <bico> rustic parcel XML and preserves leading zeros', async () => {
    const xml = `
      <consulta_dnp>
        <bico>
          <bi>
            <idbi><cn>RU</cn><rc><pc1>40059A0</pc1><pc2>2305051</pc2><car>0000</car><cc1>Q</cc1><cc2>Z</cc2></rc></idbi>
            <dt><loine><cp>40</cp><cm>059</cm></loine><cmc>059</cmc><nm>CIDONES</nm><np>SORIA</np></dt>
            <ldt>Polígono 23 Parcela 5051 CIDONES (SORIA)</ldt>
            <debi><luso>Agrario</luso><sfc>14250</sfc></debi>
          </bi>
        </bico>
      </consulta_dnp>
    `;
    global.fetch.mockResolvedValueOnce({ text: async () => xml });

    const provider = new StateProvider();
    const res = await provider.fetchFullParcelDetails('40059A02305051', 41.8, -2.6);
    expect(res.parcelDetails.isRustic).toBe(true);
    expect(res.parcelDetails.superficie).toBe('14250 m²');
    expect(res.subparcels[0].ref20).toBe('40059A023050510000QZ');
  });

  test('AlavaProvider parses refs, builds pdf_or_web config, and downloads PDF', async () => {
    expect(parseAlavaRef('595303870000010009BP')).toEqual({
      mun: '59',
      pol: '53',
      par: '387',
      ed: '1',
    });

    const alava = new AlavaProvider();
    const cfg = alava.getFichaConfig(
      {
        ref20: '595303870000010002AP',
        cargo: '2',
        mun: '59',
        polCode: '53',
        parCode: '387',
        subareaCode: '1',
        munName: 'VITORIA-GASTEIZ',
      },
      {}
    );
    expect(cfg.mode).toBe('pdf_or_web');
    expect(cfg.portalUrl).toContain('unidades.aspx');
    expect(cfg.portalInjectedJs).toContain('595303870000010002AP');

    global.fetch
      .mockResolvedValueOnce({
        ok: true,
        text: async () =>
          "<script>function go(){location.replace('fin_cedula.ashx?file=0595303870000102.pdf')}</script>",
      })
      .mockResolvedValueOnce({
        ok: true,
        arrayBuffer: async () => new Uint8Array([37, 80, 68, 70]).buffer,
      });

    const pdfRes = await cfg.fetchPdf();
    expect(pdfRes.success).toBe(true);
    expect(pdfRes.pdfBase64).toBe('JVBERg==');
    expect(pdfRes.fileUri).toContain('Cedula_Alava_0595303870000102.pdf');
  });

  test('NavarraProvider parses <td class="bi"> with nested <span> and downloads direct PDF', async () => {
    const html = `
      <INPUT TYPE="hidden" NAME="MUNICIPIO" VALUE="PAMPLONA / IRUÑA"/>
      <table>
        <tr>
          <td class="bi"><span title='Multi'>310000000001651017BW *</span><br/></td>
          <td class="unidadUrbana">5</td>
          <td> </td>
          <td>Semisótano</td>
          <td></td>
          <td class="uso">PORCHE</td>
          <td class="superficie">90,80&nbsp;</td>
        </tr>
      </table>
    `;
    const navarra = new NavarraProvider();
    const parsed = navarra._parseSubparcelsFromHTML(
      html,
      '1',
      'PZ CONSISTORIAL',
      '201',
      '1',
      '1',
      'NA_201_1_1'
    );
    expect(parsed.munName).toBe('PAMPLONA / IRUÑA');
    expect(parsed.parsed).toHaveLength(1);
    expect(parsed.parsed[0].ref20).toBe('310000000001651017BW');
    expect(parsed.parsed[0].cargo).toBe('5');
    expect(parsed.parsed[0].superficie).toBe('90,80 m²');
    expect(parsed.parsed[0].uso).toBe('PORCHE');

    const cfg = navarra.getFichaConfig(parsed.parsed[0], {});
    expect(cfg.mode).toBe('pdf_or_web');
    expect(cfg.portalInjectedJs).toContain('310000000001651017BW');

    global.fetch
      .mockResolvedValueOnce({
        ok: true,
        text: async () => 'location.replace("fin_cedula.ashx?file=20101000101005.pdf")',
      })
      .mockResolvedValueOnce({
        ok: true,
        arrayBuffer: async () => new Uint8Array([37, 80, 68, 70]).buffer,
      });

    const pdfRes = await cfg.fetchPdf();
    expect(pdfRes.success).toBe(true);
    expect(pdfRes.pdfBase64).toBe('JVBERg==');
    expect(pdfRes.fileUri).toContain('Cedula_Navarra_20101000101005.pdf');
  });

  test('BizkaiaProvider uses NF mode when numFijo exists, BI mode for 16-char ref, and PAR otherwise', () => {
    const bizkaia = new BizkaiaProvider();

    const nfCfg = bizkaia.getFichaConfig({
      ref20: '020 0010 00025 0001',
      ref16: '0200010000250001',
      numFijo: 'N1234567',
      door: '1º IZDA',
      cargo: '0001',
    });
    expect(nfCfg.mode).toBe('web');
    expect(nfCfg.injectedJs).toContain('"NF"');
    expect(nfCfg.injectedJs).toContain('"N1234567"');

    const biCfg = bizkaia.getFichaConfig({
      ref20: '020 0010 00025 0002',
      ref16: '0200010000250002',
      numFijo: '',
      door: '2º DCHA',
    });
    expect(biCfg.injectedJs).toContain('"BI"');
    expect(biCfg.injectedJs).toContain('"020 0010 00025 0002"');

    const parCfg = bizkaia.getFichaConfig({
      refCat: '020 0010 00025',
    });
    expect(parCfg.injectedJs).toContain('"PAR"');
    expect(parCfg.injectedJs).toContain('"020 0010 00025"');
  });

  test('GipuzkoaProvider returns [[lat, lon], ...] vertices from fetchParcelGeometry', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      text: async () => '',
      json: async () => ({
        features: [
          {
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [582000, 4796000],
                  [582020, 4796000],
                  [582020, 4796020],
                ],
              ],
            },
          },
        ],
      }),
    });

    const gipuzkoa = new GipuzkoaProvider();
    const verts = await gipuzkoa.fetchParcelGeometry(null, 43.3183, -1.9812);
    expect(verts).toHaveLength(3);
    expect(Array.isArray(verts[0])).toBe(true);
    expect(verts[0][0]).toBeGreaterThan(43);
    expect(verts[0][1]).toBeLessThan(-1);
  });
});

describe('StateProvider - datos oficiales ampliados (antigüedad, coeficiente, unidades constructivas)', () => {
  beforeEach(() => {
    global.fetch = jest.fn();
  });

  test('extrae antigüedad, coeficiente de participación y unidades constructivas en urbana', async () => {
    const xml = `
      <consulta_dnp>
        <bico>
          <bi>
            <idbi><cn>UR</cn><rc><pc1>1234567</pc1><pc2>VK4713F</pc2><car>0001</car><cc1>A</cc1><cc2>B</cc2></rc></idbi>
            <dt><loine><cp>28</cp><cm>079</cm></loine><cmc>900</cmc><nm>MADRID</nm><np>MADRID</np>
              <locs><lous><lourb><dp>28001</dp><dir><tv>CL</tv><nv>ALCALA</nv><pnp>10</pnp></dir></lourb></lous></locs>
            </dt>
            <ldt>CL ALCALA 10, MADRID (MADRID) 28001</ldt>
            <debi><luso>Vivienda</luso><sfc>95</sfc><cpt>3333</cpt><ant>1985</ant></debi>
            <lcons>
              <lcd>VIVIENDA</lcd>
              <dfcons><stl>95</stl></dfcons>
              <dt><lourb><loint><pt>01</pt><pu>A</pu></loint></lourb></dt>
            </lcons>
          </bi>
        </bico>
      </consulta_dnp>
    `;
    global.fetch.mockResolvedValueOnce({ text: async () => xml });

    const res = await new StateProvider().fetchFullParcelDetails(
      '1234567VK4713F0001AB',
      40.4,
      -3.7
    );

    expect(res.parcelDetails.antiguedad).toBe('1985');
    expect(res.parcelDetails.coeficiente).toBe('33,33 %');
    expect(res.parcelDetails.unidadesConstructivas).toHaveLength(1);
    expect(res.parcelDetails.unidadesConstructivas[0]).toEqual(
      expect.objectContaining({ uso: 'VIVIENDA', superficie: '95 m²' })
    );
  });

  test('en rústica de un solo inmueble no inventa antigüedad ni unidades constructivas', async () => {
    const xml = `
      <consulta_dnp>
        <bico>
          <bi>
            <idbi><cn>RU</cn><rc><pc1>40059A0</pc1><pc2>2305051</pc2><car>0000</car><cc1>Q</cc1><cc2>Z</cc2></rc></idbi>
            <dt><loine><cp>40</cp><cm>059</cm></loine><cmc>059</cmc><nm>CIDONES</nm><np>SORIA</np></dt>
            <ldt>Polígono 23 Parcela 5051 CIDONES (SORIA)</ldt>
            <debi><luso>Agrario</luso><sfc>14250</sfc></debi>
          </bi>
        </bico>
      </consulta_dnp>
    `;
    global.fetch.mockResolvedValueOnce({ text: async () => xml });

    const res = await new StateProvider().fetchFullParcelDetails('40059A02305051', 41.8, -2.6);

    expect(res.parcelDetails.antiguedad).toBe('');
    expect(res.parcelDetails.coeficiente).toBe('');
    expect(res.parcelDetails.unidadesConstructivas).toEqual([]);
  });
});
