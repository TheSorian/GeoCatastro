import * as WebBrowser from 'expo-web-browser';
import { File, Paths } from 'expo-file-system';
import { arrayBufferToBase64 } from '../../../utils/base64';
import { getNavarraHighlightInjectedJs } from '../injectedScripts';
import { notify } from '../../../design/notify';

export class NavarraProvider {
  async _queryIDENAWFS(layer, cqlFilter, signal) {
    const baseUrl = 'https://idena.navarra.es/ogc/wfs';
    const params = new URLSearchParams({
      service: 'WFS',
      version: '2.0.0',
      request: 'GetFeature',
      typeNames: layer,
      outputFormat: 'application/json',
      cql_filter: cqlFilter,
      srsName: 'EPSG:4326',
    });

    const url = `${baseUrl}?${params.toString()}`;
    const response = await fetch(url, signal ? { signal } : undefined);
    if (!response.ok) {
      throw new Error('IDENA WFS Error');
    }
    return await response.json();
  }

  async fetchFullParcelDetails(refCat, lat, lon, _userDni = '', signal) {
    let geojson = null;

    try {
      geojson = await this._queryIDENAWFS(
        'IDENA:CATAST_Pol_ParcelaUrba',
        `INTERSECTS(the_geom, POINT(${lon} ${lat}))`,
        signal
      );
      if (!geojson?.features || geojson.features.length === 0) {
        geojson = await this._queryIDENAWFS(
          'IDENA:CATAST_Pol_ParcelaRusti',
          `INTERSECTS(the_geom, POINT(${lon} ${lat}))`,
          signal
        );
      }
      if (!geojson?.features || geojson.features.length === 0) {
        geojson = await this._queryIDENAWFS(
          'IDENA:CATAST_Pol_ParcelaMixta',
          `INTERSECTS(the_geom, POINT(${lon} ${lat}))`,
          signal
        );
      }

      if (!geojson?.features || geojson.features.length === 0) {
        const delta = 0.00035;
        const bboxP = `BBOX(the_geom, ${lon - delta}, ${lat - delta}, ${lon + delta}, ${lat + delta}, 'EPSG:4326')`;
        const jsonP = await this._queryIDENAWFS('IDENA:CATAST_Txt_Portal', bboxP, signal);

        if (jsonP?.features && jsonP.features.length > 0) {
          let best = null;
          let minDist = Infinity;
          for (const f of jsonP.features) {
            const coords = f.geometry?.coordinates;
            if (coords) {
              const d = Math.hypot(coords[0] - lon, coords[1] - lat);
              if (d < minDist) {
                minDist = d;
                best = f;
              }
            }
          }
          if (best?.properties?.IDCATASTRO) {
            geojson = await this._queryIDENAWFS(
              'IDENA:CATAST_Pol_ParcelaUrba',
              `IDCATASTRO = ${best.properties.IDCATASTRO}`,
              signal
            );
          }
        }
      }

      if (geojson?.features && geojson.features.length > 0) {
        const properties = geojson.features[0].properties;
        const munCode = properties.CMUNICIPIO || properties.MUNICIPIO || '';
        const polCode = properties.POLIGONO || '';
        const parCode = properties.PARCELA || '';
        const munNameFromProps = properties.NOMMUN || properties.MUNICIPIO_DESC || '';
        const mainAddress =
          properties.DIRECCION ||
          properties.PARAJE ||
          `Parcela ${parCode}, Polígono ${polCode} (${munCode})`;

        const { subparcels: parsedSubparcels, resolvedMunName } = await this._fetchNavarraInmuebles(
          munCode,
          polCode,
          parCode,
          refCat,
          mainAddress,
          munNameFromProps,
          signal
        );

        const realAddress =
          parsedSubparcels[0]?.address && !parsedSubparcels[0].address.startsWith('Parcela')
            ? parsedSubparcels[0].address
            : mainAddress;

        const first = parsedSubparcels[0] || {};
        const singleUnit = parsedSubparcels.length === 1;
        const finalMunName = resolvedMunName || munNameFromProps || '';

        return {
          parcelDetails: {
            refCat,
            ref20: singleUnit ? first.ref20 || refCat : refCat,
            lat,
            lon,
            address: realAddress,
            count: parsedSubparcels.length,
            del: munCode,
            mun: polCode,
            munCode,
            polCode,
            parCode,
            munName: finalMunName,
            subareaCode: singleUnit ? first.subareaCode || '1' : '',
            cargo: singleUnit ? first.cargo || '' : '',
            superficie: singleUnit ? first.superficie || '' : '',
            uso: singleUnit ? first.uso || '' : '',
            noExactBuilding: false,
          },
          subparcels: parsedSubparcels,
        };
      }
    } catch (e) {
      if (e?.name !== 'AbortError') {
        console.warn('Error consultando detalles Navarra WFS', e);
      }
    }

    return {
      parcelDetails: {
        refCat,
        ref20: refCat,
        lat,
        lon,
        address: 'Ubicación Seleccionada (Navarra)',
        count: 1,
        del: '',
        mun: '',
        noExactBuilding: false,
      },
      subparcels: [{ id: refCat, ref20: refCat, interior: 'Parcela', address: 'Navarra' }],
    };
  }

  _extractMunNameFromHtml(html) {
    if (!html) return '';
    const inputMatch = html.match(
      /<INPUT[^>]*NAME=["']?MUNICIPIO["']?[^>]*VALUE=["']([^"']+)["']/i
    );
    if (inputMatch && inputMatch[1]) return inputMatch[1].trim();
    const thMatch = html.match(/<th>\s*Municipio:\s*<\/th>\s*<td>([^<]+)<\/td>/i);
    if (thMatch && thMatch[1]) {
      return thMatch[1].replace(/\(\d+\)\s*$/, '').trim();
    }
    return '';
  }

  _parseSubparcelsFromHTML(htmlSub, S, mainAddress, cMun, cPol, cPar, refCat, initialMunName = '') {
    let subAddress = '';
    const dataIdx = htmlSub.indexOf('var data =');
    if (dataIdx !== -1) {
      const endIdx = htmlSub.indexOf('if (col', dataIdx);
      const dataSub = htmlSub.substring(dataIdx, endIdx !== -1 ? endIdx : dataIdx + 500);
      const rawItems = dataSub.split('],[');
      if (rawItems.length > 0) {
        const first = rawItems[0];
        const parts = first.split(',');
        if (parts.length >= 3) {
          const via = parts[1].replace(/['"]/g, '').trim();
          const num = parts[2].replace(/['"\]]/g, '').trim();
          subAddress = [via, num].filter(Boolean).join(' ');
        }
      }
    }
    if (!subAddress) subAddress = mainAddress;

    const munName = this._extractMunNameFromHtml(htmlSub) || initialMunName;
    const parsed = [];
    const trMatches = [...htmlSub.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)];

    for (const trMatch of trMatches) {
      const rowHtml = trMatch[1];
      if (!/class=["']?bi["']?/i.test(rowHtml)) continue;

      const tds = [...rowHtml.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) =>
        m[1]
          .replace(/<[^>]+>/g, ' ')
          .replace(/&nbsp;/gi, ' ')
          .replace(/\s+/g, ' ')
          .trim()
      );

      if (tds.length < 2) continue;

      const biRef = (tds[0] || '').replace(/\*/g, '').trim() || refCat;
      const uuId = (tds[1] || '').trim();
      const esc = tds[2] || '';
      const planta = tds[3] || '';
      const puerta = tds[4] || '';
      const uso = tds[5] || '';
      const rawSup = tds[6] || '';
      const superficie = rawSup ? `${rawSup} m²` : '';

      const streetPrefix = subAddress ? `[${subAddress}] ` : S ? `[Subárea ${S}] ` : '';
      const interiorDesc =
        streetPrefix +
        [
          esc,
          planta ? `Planta ${planta}` : '',
          puerta ? `Puerta ${puerta}` : '',
          superficie,
          uso ? `(${uso})` : '',
        ]
          .filter(Boolean)
          .join(' ');

      if (biRef) {
        parsed.push({
          id: `${biRef}_${uuId}`,
          ref20: biRef,
          cargo: uuId,
          address: subAddress,
          interior: interiorDesc || 'Inmueble / Piso',
          superficie,
          uso,
          muni: cMun,
          munName,
          munCode: cMun,
          polCode: cPol,
          prov: 'Navarra',
          del: cMun,
          mun: cPol,
          parCode: cPar,
          subareaCode: S || '1',
        });
      }
    }

    return { parsed, munName };
  }

  async _fetchNavarraInmuebles(cMun, cPol, cPar, refCat, mainAddress, initialMunName = '', signal) {
    let allSubparcels = [];
    let resolvedMunName = initialMunName;
    try {
      const urlParcela = `https://catastro.navarra.es/ref_catastral/unidades.aspx?C=${cMun}&PO=${cPol}&PA=${cPar}&lang=es`;
      const resParcela = await fetch(urlParcela, signal ? { signal } : undefined);
      const htmlParcela = await resParcela.text();

      const directRes = this._parseSubparcelsFromHTML(
        htmlParcela,
        '',
        mainAddress,
        cMun,
        cPol,
        cPar,
        refCat,
        resolvedMunName
      );
      if (directRes.munName) resolvedMunName = directRes.munName;

      const subareaMatches = [...htmlParcela.matchAll(/onClick="unidades\((\d+)\)"/gi)];
      const subareas = [...new Set(subareaMatches.map((m) => m[1]))];

      if (subareas.length === 0) {
        if (directRes.parsed.length > 0) {
          return { subparcels: directRes.parsed, resolvedMunName };
        }
        allSubparcels.push({
          id: refCat,
          ref20: refCat,
          cargo: '',
          address: mainAddress,
          interior: 'Parcela / Inmueble Único',
          muni: cMun,
          munName: resolvedMunName,
          munCode: cMun,
          polCode: cPol,
          prov: 'Navarra',
          del: cMun,
          mun: cPol,
          parCode: cPar,
          subareaCode: '1',
        });
        return { subparcels: allSubparcels, resolvedMunName };
      }

      const fetchPromises = subareas.map(async (S) => {
        const urlSub = `https://catastro.navarra.es/ref_catastral/unidades.aspx?C=${cMun}&PO=${cPol}&PA=${cPar}&S=${S}&lang=es`;
        const resSub = await fetch(urlSub, signal ? { signal } : undefined);
        const htmlSub = await resSub.text();
        return this._parseSubparcelsFromHTML(
          htmlSub,
          S,
          mainAddress,
          cMun,
          cPol,
          cPar,
          refCat,
          resolvedMunName
        );
      });

      const results = await Promise.all(fetchPromises);
      results.forEach((res) => {
        if (res.munName) resolvedMunName = res.munName;
        allSubparcels = allSubparcels.concat(res.parsed);
      });

      if (allSubparcels.length === 0) {
        if (directRes.parsed.length > 0) {
          return { subparcels: directRes.parsed, resolvedMunName };
        }
        allSubparcels.push({
          id: refCat,
          ref20: refCat,
          cargo: '',
          address: mainAddress,
          interior: 'Parcela de Navarra',
          munName: resolvedMunName,
          munCode: cMun,
          polCode: cPol,
          del: cMun,
          mun: cPol,
          parCode: cPar,
          subareaCode: '1',
        });
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        console.warn('Error parseando inmuebles HTML Navarra', err);
      }
    }
    return { subparcels: allSubparcels, resolvedMunName };
  }

  /**
   * Genera y descarga directamente la Cédula Parcelaria oficial en PDF desde Navarra (sin CAPTCHA).
   */
  async fetchOfficialCedulaPdf({
    mun,
    pol,
    par,
    subarea = '1',
    uuId = '',
    munName = '',
    allUnits = false,
  }) {
    try {
      if (!mun || !par) {
        return { success: false, reason: 'list_required' };
      }

      const params = new URLSearchParams({
        MUNICIPIO: String(munName || ''),
        CODIGO_MUNICIPIO: String(mun),
        POLIGONO: String(pol || '1'),
        PARCELA: String(par),
        SUBAREA: String(subarea || '1'),
        UU: String(uuId || ''),
        PLANTA: '',
        TIPO: '',
        TODASSUBA: 'false',
        TODASUU: allUnits ? 'true' : 'false',
      });

      const postRes = await fetch('https://catastro.navarra.es/cedula/cedula.aspx', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'Mozilla/5.0',
        },
        body: params.toString(),
      });

      if (!postRes.ok) {
        return { success: false, reason: 'list_required' };
      }

      const html = await postRes.text();
      const match = html.match(/fin_cedula\.ashx\?file=([^'"\s]+\.pdf)/i);
      if (!match || !match[1]) {
        return { success: false, reason: 'list_required' };
      }

      const pdfFile = match[1].trim();
      const pdfUrl = `https://catastro.navarra.es/cedula/fin_cedula.ashx?file=${encodeURIComponent(
        pdfFile
      )}`;
      const pdfRes = await fetch(pdfUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!pdfRes.ok) {
        return { success: false, reason: 'list_required' };
      }

      const buffer = await pdfRes.arrayBuffer();
      const pdfBase64 = arrayBufferToBase64(buffer);
      if (!pdfBase64) {
        return { success: false, reason: 'list_required' };
      }

      const localName = `Cedula_Navarra_${pdfFile.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const cacheFile = new File(Paths.cache, localName);
      cacheFile.create({ intermediates: true, overwrite: true });
      cacheFile.write(pdfBase64, { encoding: 'base64' });

      return {
        success: true,
        fileUri: cacheFile.uri,
        pdfBase64,
        pdfUrl,
      };
    } catch (e) {
      console.warn('Error descargando Cédula PDF Navarra:', e);
      return { success: false, reason: 'list_required', error: e };
    }
  }

  /**
   * Configuración unificada para abrir Ficha PDF directa o Portal Web resaltado de Navarra.
   */
  getFichaConfig(item, parcelDetails) {
    const ref = item?.ref20 || item?.refCat || parcelDetails?.ref20 || parcelDetails?.refCat || '';
    let mun = item?.munCode || item?.del || parcelDetails?.munCode || parcelDetails?.del || '';
    let pol = item?.polCode || item?.mun || parcelDetails?.polCode || parcelDetails?.mun || '';
    let par = item?.parCode || parcelDetails?.parCode || '';
    const subarea = item?.subareaCode || parcelDetails?.subareaCode || '1';
    const uuId = item?.cargo || '';
    const munName = item?.munName || parcelDetails?.munName || '';

    if (!mun && String(ref).startsWith('NA_')) {
      const parts = String(ref).split('_');
      if (parts.length >= 4) {
        mun = parts[1];
        pol = parts[2];
        par = parts[3];
      }
    }

    let portalUrl = `https://catastro.navarra.es/ref_catastral/unidades.aspx?C=${encodeURIComponent(
      mun
    )}&PO=${encodeURIComponent(pol)}&PA=${encodeURIComponent(par)}&lang=es`;
    if (subarea) {
      portalUrl += `&S=${encodeURIComponent(subarea)}`;
    }

    const title = uuId
      ? `Cédula · Unidad ${uuId}`
      : item?.interior
        ? `Cédula · ${item.interior.slice(0, 28)}`
        : 'Cédula Parcelaria · Navarra';

    return {
      mode: 'pdf_or_web',
      title,
      accentColor: '#dc2626',
      headers: {},
      portalUrl,
      portalInjectedJs: getNavarraHighlightInjectedJs(ref, uuId),
      fetchPdf: () =>
        this.fetchOfficialCedulaPdf({
          mun,
          pol,
          par,
          subarea,
          uuId,
          munName,
          allUnits: !uuId,
        }),
    };
  }

  async fetchParcelByCoords(lat, lon, _userDni = '', signal) {
    try {
      let geojson = await this._queryIDENAWFS(
        'IDENA:CATAST_Pol_ParcelaUrba',
        `INTERSECTS(the_geom, POINT(${lon} ${lat}))`,
        signal
      );

      if (!geojson?.features || geojson.features.length === 0) {
        geojson = await this._queryIDENAWFS(
          'IDENA:CATAST_Pol_ParcelaRusti',
          `INTERSECTS(the_geom, POINT(${lon} ${lat}))`,
          signal
        );
      }
      if (!geojson?.features || geojson.features.length === 0) {
        geojson = await this._queryIDENAWFS(
          'IDENA:CATAST_Pol_ParcelaMixta',
          `INTERSECTS(the_geom, POINT(${lon} ${lat}))`,
          signal
        );
      }

      if (!geojson?.features || geojson.features.length === 0) {
        const delta = 0.00035;
        const bboxP = `BBOX(the_geom, ${lon - delta}, ${lat - delta}, ${lon + delta}, ${lat + delta}, 'EPSG:4326')`;
        const jsonP = await this._queryIDENAWFS('IDENA:CATAST_Txt_Portal', bboxP, signal);

        if (jsonP?.features && jsonP.features.length > 0) {
          let best = null;
          let minDist = Infinity;
          for (const f of jsonP.features) {
            const coords = f.geometry?.coordinates;
            if (coords) {
              const d = Math.hypot(coords[0] - lon, coords[1] - lat);
              if (d < minDist) {
                minDist = d;
                best = f;
              }
            }
          }
          if (best?.properties?.IDCATASTRO) {
            geojson = await this._queryIDENAWFS(
              'IDENA:CATAST_Pol_ParcelaUrba',
              `IDCATASTRO = ${best.properties.IDCATASTRO}`,
              signal
            );
          }
        }
      }

      if (!geojson?.features || geojson.features.length === 0) {
        const delta = 0.0003;
        const bboxU = `BBOX(the_geom, ${lon - delta}, ${lat - delta}, ${lon + delta}, ${lat + delta}, 'EPSG:4326')`;
        geojson = await this._queryIDENAWFS('IDENA:CATAST_Pol_ParcelaUrba', bboxU, signal);
      }

      if (geojson?.features && geojson.features.length > 0) {
        const properties = geojson.features[0].properties;
        const cMun = properties.CMUNICIPIO || properties.MUNICIPIO || '000';
        const cPol = properties.POLIGONO || '000';
        const cPar = properties.PARCELA || '00000';
        const refCatastral =
          properties.RC || properties.REFCATASTRAL || `NA_${cMun}_${cPol}_${cPar}`;

        return { found: true, ref: refCatastral, lat, lon };
      }
    } catch (e) {
      if (e?.name !== 'AbortError') {
        console.warn('Error en fetchParcelByCoords Navarra', e);
      }
    }

    return { found: false, lat, lon };
  }

  async getCoordsFromRC(rc) {
    try {
      const filter = `RC = '${rc}' OR REFCATASTRAL = '${rc}'`;
      let geojson = await this._queryIDENAWFS('IDENA:CATAST_Pol_ParcelaUrba', filter);
      if (!geojson?.features || geojson.features.length === 0) {
        geojson = await this._queryIDENAWFS('IDENA:CATAST_Pol_ParcelaRusti', filter);
      }

      if (geojson?.features && geojson.features.length > 0) {
        const geom = geojson.features[0].geometry;
        let coords;
        if (geom.type === 'MultiPolygon') {
          coords = geom.coordinates[0][0][0];
        } else if (geom.type === 'Polygon') {
          coords = geom.coordinates[0][0];
        }

        if (coords) {
          return { found: true, lat: coords[1], lon: coords[0], ref: rc };
        }
      }
    } catch (e) {
      console.warn('Error en getCoordsFromRC Navarra', e);
    }
    return { found: false };
  }

  async openOfficialFicha(refCat, delCode, munCode, parCode, subareaCode) {
    try {
      let municipio = delCode || '';
      let poligono = munCode || '';
      let parcela = parCode || '';

      if (!municipio && String(refCat).startsWith('NA_')) {
        const parts = String(refCat).split('_');
        if (parts.length >= 4) {
          municipio = parts[1];
          poligono = parts[2];
          parcela = parts[3];
        }
      }

      let url = `https://catastro.navarra.es/ref_catastral/unidades.aspx?C=${municipio}&PO=${poligono}&PA=${parcela}&lang=es`;
      if (subareaCode) {
        url += `&S=${subareaCode}`;
      }

      await WebBrowser.openBrowserAsync(url, {
        toolbarColor: '#dc2626',
        controlsColor: '#ffffff',
        showTitle: true,
      });
    } catch (err) {
      notify('No se pudo abrir la Ficha del Catastro de Navarra.', 'error', { title: 'Error' });
    }
  }

  async fetchParcelGeometry(refCat, lat, lon) {
    try {
      if (!lat || !lon) return [];
      let geojson = await this._queryIDENAWFS(
        'IDENA:CATAST_Pol_ParcelaUrba',
        `INTERSECTS(the_geom, POINT(${lon} ${lat}))`
      );
      if (!geojson?.features || geojson.features.length === 0) {
        geojson = await this._queryIDENAWFS(
          'IDENA:CATAST_Pol_ParcelaRusti',
          `INTERSECTS(the_geom, POINT(${lon} ${lat}))`
        );
      }
      if (!geojson?.features || geojson.features.length === 0) {
        geojson = await this._queryIDENAWFS(
          'IDENA:CATAST_Pol_ParcelaMixta',
          `INTERSECTS(the_geom, POINT(${lon} ${lat}))`
        );
      }
      if (!geojson?.features || geojson.features.length === 0) return [];

      const geom = geojson.features[0].geometry;
      const vertices = [];
      const extractRings = (coords) => {
        if (!Array.isArray(coords)) return;
        if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
          vertices.push([coords[1], coords[0]]);
        } else {
          coords.forEach(extractRings);
        }
      };
      extractRings(geom.coordinates);
      return vertices;
    } catch (e) {
      return [];
    }
  }

  getWMSUrl() {
    return 'https://idena.navarra.es/ogc/wms';
  }

  getWMSLayers() {
    return 'catastro';
  }
}
