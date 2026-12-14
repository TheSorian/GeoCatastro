import * as WebBrowser from 'expo-web-browser';
import { File, Paths } from 'expo-file-system';
import { arrayBufferToBase64 } from '../../../utils/base64';
import { getAlavaHighlightInjectedJs } from '../injectedScripts';
import { notify } from '../../../design/notify';

/**
 * Extrae municipio, polígono, parcela y edificio de cualquier referencia de Álava.
 */
export function parseAlavaRef(refCat) {
  if (!refCat) return null;
  const clean = String(refCat).trim().toUpperCase();

  // Formato 20 caracteres: MM PP PPPP SSSSSS UUUU CC
  if (clean.length === 20) {
    const mun = String(parseInt(clean.substring(0, 2), 10));
    const pol = String(parseInt(clean.substring(2, 4), 10));
    const par = String(parseInt(clean.substring(4, 8), 10));
    const ed = String(parseInt(clean.substring(8, 14), 10));
    return { mun, pol, par, ed: ed || '1' };
  }

  // Formato 11 dígitos: MMM PPPP PPPP
  if (clean.length === 11) {
    const mun = String(parseInt(clean.substring(0, 3), 10));
    const pol = String(parseInt(clean.substring(3, 7), 10));
    const par = String(parseInt(clean.substring(7, 11), 10));
    return { mun, pol, par, ed: '' };
  }

  const digits = clean.replace(/\D/g, '');
  if (digits.length >= 11) {
    const mun = String(parseInt(digits.substring(0, 3), 10));
    const pol = String(parseInt(digits.substring(3, 7), 10));
    const par = String(parseInt(digits.substring(7, 11), 10));
    return { mun, pol, par, ed: '' };
  }

  return null;
}

export class AlavaProvider {
  async _queryGeoArabaWMS(lat, lon, signal) {
    try {
      const delta = 0.0006;
      const bbox = `${lon - delta},${lat - delta},${lon + delta},${lat + delta}`;
      const layers = ['PartzelaHiritarrak_ParcelasUrbanas', 'PartzelaLandatarrak_ParcelasRusticas'];

      for (const layer of layers) {
        const urlGFI = `https://geo.araba.eus/WMS_Katastroa?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetFeatureInfo&LAYERS=${layer}&QUERY_LAYERS=${layer}&INFO_FORMAT=application/vnd.ogc.gml&X=50&Y=50&WIDTH=101&HEIGHT=101&SRS=EPSG:4326&BBOX=${bbox}`;

        const res = await fetch(urlGFI, signal ? { signal } : undefined);
        if (!res.ok) continue;
        const xml = await res.text();

        const munMatch = xml.match(/MUNICIPIO="([^"]+)"/i);
        const polMatch = xml.match(/POLIGONO="([^"]+)"/i);
        const parMatch = xml.match(/TXPARCELA="([^"]+)"/i);
        const refMatch = xml.match(/REF_CATASTRAL="([^"]+)"/i);
        const txtMunMatch = xml.match(/TXT_MUNICIPIO="([^"]+)"/i);

        if (munMatch && polMatch && parMatch) {
          const rawMun = munMatch[1];
          const rawPol = polMatch[1];
          const rawPar = parMatch[1];
          const munCode = String(parseInt(rawMun, 10));
          const polCode = String(parseInt(rawPol, 10));
          const parCode = String(parseInt(rawPar, 10));
          const refCat = refMatch
            ? refMatch[1]
            : rawMun.padStart(3, '0') + rawPol.padStart(4, '0') + rawPar.padStart(4, '0');
          return {
            munCode,
            polCode,
            parCode,
            refCat,
            munName: txtMunMatch ? txtMunMatch[1] : 'Álava',
          };
        }
      }
    } catch (e) {
      if (e?.name !== 'AbortError') {
        console.warn('Error consultando WMS GeoAraba:', e);
      }
    }
    return null;
  }

  async fetchParcelByCoords(lat, lon, _userDni = '', signal) {
    try {
      let info = await this._queryGeoArabaWMS(lat, lon, signal);

      if (!info) {
        const delta = 0.00035;
        const offsets = [
          [delta, delta],
          [-delta, -delta],
          [delta, -delta],
          [-delta, delta],
        ];
        const results = await Promise.all(
          offsets.map(([dx, dy]) => this._queryGeoArabaWMS(lat + dy, lon + dx, signal))
        );
        info = results.find(Boolean) || null;
      }

      if (info && info.refCat) {
        return { found: true, ref: info.refCat, lat, lon };
      }
    } catch (e) {
      if (e?.name !== 'AbortError') {
        console.warn('Error en fetchParcelByCoords Álava:', e);
      }
    }

    return { found: false, lat, lon };
  }

  async fetchFullParcelDetails(refCat, lat, lon, _userDni = '', signal) {
    try {
      let info = null;
      if (lat && lon) {
        info = await this._queryGeoArabaWMS(lat, lon, signal);
      }

      let munCode = info?.munCode || '';
      let polCode = info?.polCode || '';
      let parCode = info?.parCode || '';
      let munName = info?.munName || 'Álava';
      const cleanRef = info?.refCat || refCat || '';

      if ((!munCode || !polCode || !parCode) && refCat) {
        const parsed = parseAlavaRef(refCat);
        if (parsed) {
          munCode = parsed.mun;
          polCode = parsed.pol;
          parCode = parsed.par;
        }
      }

      const mainAddress = `Parcela ${parCode}, Polígono ${polCode} (${munName})`;
      const { subparcels: parsedSubparcels, resolvedMunName } = await this._fetchAlavaInmuebles(
        munCode,
        polCode,
        parCode,
        cleanRef,
        mainAddress,
        munName,
        signal
      );

      const finalMunName = resolvedMunName || munName;
      const realAddress =
        parsedSubparcels[0]?.address && !parsedSubparcels[0].address.startsWith('Parcela')
          ? parsedSubparcels[0].address
          : mainAddress;

      const first = parsedSubparcels[0] || {};
      const singleUnit = parsedSubparcels.length === 1;

      return {
        parcelDetails: {
          refCat: cleanRef,
          ref20: singleUnit ? first.ref20 || cleanRef : cleanRef,
          lat,
          lon,
          address: realAddress,
          count: parsedSubparcels.length,
          del: '01',
          mun: munCode,
          munName: finalMunName,
          parCode,
          polCode,
          subareaCode: singleUnit ? first.subareaCode || '' : '',
          cargo: singleUnit ? first.cargo || '' : '',
          superficie: singleUnit ? first.superficie || '' : '',
          uso: singleUnit ? first.uso || '' : '',
          noExactBuilding: false,
        },
        subparcels: parsedSubparcels,
      };
    } catch (e) {
      if (e?.name !== 'AbortError') {
        console.warn('Error en fetchFullParcelDetails Álava:', e);
      }
    }

    return {
      parcelDetails: {
        refCat: refCat || 'Álava',
        ref20: refCat || 'Álava',
        lat,
        lon,
        address: 'Ubicación Seleccionada (Álava / Araba)',
        count: 1,
        del: '01',
        mun: '',
        noExactBuilding: false,
      },
      subparcels: [{ id: refCat, ref20: refCat, interior: 'Parcela', address: 'Álava' }],
    };
  }

  async _fetchAlavaInmuebles(cMun, cPol, cPar, refCat, mainAddress, initialMunName = '', signal) {
    let allSubparcels = [];
    let resolvedMunName = initialMunName;
    if (!cMun || !cPol || !cPar) {
      return { subparcels: allSubparcels, resolvedMunName };
    }

    try {
      let baseStreetAddr = mainAddress;
      try {
        const urlSubp = `https://catastroalava.tracasa.es/ref_catastral/subparcelas.aspx?C=${cMun}&PO=${cPol}&PA=${cPar}&lang=es`;
        const resSubp = await fetch(urlSubp, signal ? { signal } : undefined);
        const htmlSubp = await resSubp.text();
        const mSubpMatch = htmlSubp.match(
          /<input[^>]*name=["']?M["']?[^>]*value=["']([^"']+)["']/i
        );
        if (mSubpMatch && mSubpMatch[1]) {
          resolvedMunName = mSubpMatch[1].trim();
        }
        const rowsSubp = htmlSubp.split('<tr align="center">');
        if (rowsSubp.length > 1) {
          const chunk = rowsSubp[1].split('</tr>')[0];
          const tds = [...chunk.matchAll(/<td[^>]*>([^<]*)<*/gi)].map((m) => m[1].trim());
          const calle = tds[0] || '';
          const portal = tds[1] || '';
          if (calle) {
            baseStreetAddr = [calle, portal].filter(Boolean).join(' ');
          }
        }
      } catch (err) {}

      const urlEdificios = `https://catastroalava.tracasa.es/ref_catastral/edificios.aspx?C=${cMun}&PO=${cPol}&PA=${cPar}&lang=es`;
      const resEd = await fetch(urlEdificios, signal ? { signal } : undefined);
      const htmlEd = await resEd.text();
      const mEdMatch = htmlEd.match(/<input[^>]*name=["']?M["']?[^>]*value=["']([^"']+)["']/i);
      if (mEdMatch && mEdMatch[1]) {
        resolvedMunName = mEdMatch[1].trim();
      }

      const edMatches = [...htmlEd.matchAll(/go\((\d+),this\)/g)].map((m) => m[1]);
      const edificios = [...new Set(edMatches)];
      const edificiosToFetch = edificios.length > 0 ? edificios : ['1'];

      const fetchPromises = edificiosToFetch.map(async (ed) => {
        try {
          const urlUnidades = `https://catastroalava.tracasa.es/ref_catastral/unidades.aspx?C=${cMun}&PO=${cPol}&PA=${cPar}&S=&E=${ed}&lang=es`;
          const resU = await fetch(urlUnidades, signal ? { signal } : undefined);
          const htmlU = await resU.text();

          const mInputMatch = htmlU.match(
            /<input[^>]*name=["']?M["']?[^>]*value=["']([^"']+)["']/i
          );
          if (mInputMatch && mInputMatch[1]) {
            resolvedMunName = mInputMatch[1].trim();
          }

          const dirMatch = htmlU.match(/Direcci[oó]n:\s*<\/td><td class=valor>([^<]+)<\/td>/i);
          const subAddress = dirMatch ? dirMatch[1].trim() : baseStreetAddr;

          const rows = htmlU.split('<tr align="center">');
          const parsed = [];

          for (let i = 1; i < rows.length; i++) {
            const chunk = rows[i].split('</tr>')[0];
            const tds = [...chunk.matchAll(/<td[^>]*>([^<]*)<*/gi)].map((m) =>
              m[1].trim().replace(/&nbsp;/g, '')
            );
            const uuId = tds[0] || '';
            const biRef = tds[1] || refCat;
            const esc = tds[2] || '';
            const planta = tds[3] || '';
            const puerta = tds[4] || '';
            const rawSup = tds[5] || '';
            const uso = tds[8] || '';
            const superficie = rawSup && rawSup !== '0,00' ? `${rawSup} m²` : '';

            const streetPrefix = subAddress ? `[${subAddress}] ` : '';
            const interiorDesc =
              streetPrefix +
              [
                esc ? 'Esc. ' + esc : '',
                planta ? 'Planta ' + planta : '',
                puerta ? 'Pta. ' + puerta : '',
                superficie,
                uso ? '(' + uso + ')' : '',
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
                munName: resolvedMunName,
                prov: 'Álava',
                del: '01',
                mun: cMun,
                parCode: cPar,
                polCode: cPol,
                subareaCode: ed,
              });
            }
          }
          return parsed;
        } catch (err) {
          return [];
        }
      });

      const results = await Promise.all(fetchPromises);
      results.forEach((arr) => {
        allSubparcels = allSubparcels.concat(arr);
      });

      if (allSubparcels.length === 0) {
        allSubparcels.push({
          id: refCat,
          ref20: refCat,
          cargo: '',
          address: baseStreetAddr,
          interior: 'Parcela / Inmueble Único',
          muni: cMun,
          munName: resolvedMunName,
          prov: 'Álava',
          del: '01',
          mun: cMun,
          parCode: cPar,
          polCode: cPol,
          subareaCode: '',
        });
      }
    } catch (e) {
      console.warn('Error parseando inmuebles Álava:', e);
    }
    return { subparcels: allSubparcels, resolvedMunName };
  }

  /**
   * Genera y descarga directamente la Cédula Parcelaria oficial en PDF (sin CAPTCHA).
   */
  async fetchOfficialCedulaPdf({ mun, pol, par, ed = '', uuId = '', munName = '' }) {
    try {
      if (!mun || !par) {
        return { success: false, reason: 'list_required' };
      }

      const params = new URLSearchParams({
        lang: 'es',
        C: String(mun),
        PO: String(pol || '1'),
        PA: String(par),
        S: '',
        E: String(ed || ''),
        U: String(uuId || ''),
        M: String(munName || ''),
        ENVIO: 'on-line',
        AGRUPACION: '',
      });

      const postRes = await fetch('https://catastroalava.tracasa.es/ref_catastral/cedula.aspx', {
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
      const pdfUrl = `https://catastroalava.tracasa.es/ref_catastral/fin_cedula.ashx?file=${encodeURIComponent(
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

      const localName = `Cedula_Alava_${pdfFile.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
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
      console.warn('Error descargando Cédula PDF Álava:', e);
      return { success: false, reason: 'list_required', error: e };
    }
  }

  /**
   * Configuración unificada para abrir Ficha PDF directa o Portal Web resaltado de Álava.
   */
  getFichaConfig(item, parcelDetails) {
    const ref = item?.ref20 || item?.refCat || parcelDetails?.ref20 || parcelDetails?.refCat || '';
    const parsed = parseAlavaRef(ref);

    const mun = item?.mun || parcelDetails?.mun || parsed?.mun || '';
    const pol = item?.polCode || parcelDetails?.polCode || parsed?.pol || '1';
    const par = item?.parCode || parcelDetails?.parCode || parsed?.par || '';
    const ed = item?.subareaCode || parcelDetails?.subareaCode || parsed?.ed || '';
    const uuId = item?.cargo || '';
    const munName = item?.munName || parcelDetails?.munName || '';

    const portalUrl =
      mun && par
        ? ed
          ? `https://catastroalava.tracasa.es/ref_catastral/unidades.aspx?C=${encodeURIComponent(
              mun
            )}&PO=${encodeURIComponent(pol)}&PA=${encodeURIComponent(par)}&S=&E=${encodeURIComponent(
              ed
            )}&lang=es`
          : `https://catastroalava.tracasa.es/ref_catastral/edificios.aspx?C=${encodeURIComponent(
              mun
            )}&PO=${encodeURIComponent(pol)}&PA=${encodeURIComponent(par)}&S=&lang=es`
        : 'https://catastroalava.tracasa.es/ref_catastral/edificios.aspx';

    const title = uuId
      ? `Cédula · Unidad ${uuId}`
      : item?.interior
        ? `Cédula · ${item.interior.slice(0, 28)}`
        : 'Cédula Catastral · Álava';

    return {
      mode: 'pdf_or_web',
      title,
      accentColor: '#a5294a',
      headers: {},
      portalUrl,
      portalInjectedJs: getAlavaHighlightInjectedJs(ref, uuId),
      fetchPdf: () => this.fetchOfficialCedulaPdf({ mun, pol, par, ed, uuId, munName }),
    };
  }

  async getCoordsFromRC(rc) {
    try {
      const parsed = parseAlavaRef(rc);
      if (parsed) {
        const cMun = parseInt(parsed.mun, 10);
        const cPol = parseInt(parsed.pol, 10);
        const cPar = parseInt(parsed.par, 10);
        const geom = await this.fetchParcelGeometry(rc, null, null, cMun, cPol, cPar);
        if (geom && geom.length > 0) {
          return { found: true, lat: geom[0][0], lon: geom[0][1], ref: rc };
        }
      }
    } catch (e) {}
    return { found: false };
  }

  async openOfficialFicha(refCat, _delCode, munCode, parCode, subareaCode, polCode) {
    try {
      let cMun = munCode || '';
      let cPol = polCode || '';
      let cPar = parCode || '';
      let cEd = subareaCode || '';

      const parsed = parseAlavaRef(refCat);
      if (parsed) {
        if (!cMun) cMun = parsed.mun;
        if (!cPol) cPol = parsed.pol;
        if (!cPar) cPar = parsed.par;
        if (!cEd && parsed.ed) cEd = parsed.ed;
      }

      if (cMun && cPar) {
        const url = cEd
          ? `https://catastroalava.tracasa.es/ref_catastral/unidades.aspx?C=${cMun}&PO=${
              cPol || '1'
            }&PA=${cPar}&S=&E=${cEd}&lang=es`
          : `https://catastroalava.tracasa.es/ref_catastral/edificios.aspx?C=${cMun}&PO=${
              cPol || '1'
            }&PA=${cPar}&S=&lang=es`;

        await WebBrowser.openBrowserAsync(url, {
          toolbarColor: '#a5294a',
          controlsColor: '#ffffff',
          showTitle: true,
        });
        return;
      }

      await WebBrowser.openBrowserAsync(
        'https://catastroalava.tracasa.es/ref_catastral/edificios.aspx'
      );
    } catch (e) {
      notify('No se pudo abrir la ficha oficial de Álava.', 'error', { title: 'Error' });
    }
  }

  async fetchParcelGeometry(refCat, lat, lon, munOverride, polOverride, parOverride) {
    try {
      let cMun = munOverride;
      let cPol = polOverride;
      let cPar = parOverride;

      if (!cMun && lat && lon) {
        const info = await this._queryGeoArabaWMS(lat, lon);
        if (info) {
          cMun = info.munCode;
          cPol = info.polCode;
          cPar = info.parCode;
        }
      }

      if (!cMun && refCat) {
        const parsed = parseAlavaRef(refCat);
        if (parsed) {
          cMun = parsed.mun;
          cPol = parsed.pol;
          cPar = parsed.par;
        }
      }

      if (cMun && cPar) {
        const literal = String(cMun) + String(cPol || '1') + String(cPar).padStart(4, '0');
        const filter = `<fes:Filter xmlns:fes="http://www.opengis.net/fes/2.0"><fes:PropertyIsEqualTo><fes:ValueReference>cp:inspireId/base:Identifier/base:localId</fes:ValueReference><fes:Literal>${literal}</fes:Literal></fes:PropertyIsEqualTo></fes:Filter>`;
        const url =
          'https://geo.araba.eus/WFS_INSPIRE_CP_V4?service=WFS&version=2.0.0&request=GetFeature&filter=' +
          encodeURIComponent(filter) +
          '&typenames=cp:CadastralParcel&count=1&srsName=urn:ogc:def:crs:EPSG::4326';

        const res = await fetch(url);
        const text = await res.text();
        const matches = [...text.matchAll(/<gml:posList[^>]*>([^<]+)<\/gml:posList>/gi)];
        if (matches && matches.length > 0) {
          const vertices = [];
          for (const m of matches) {
            if (!m[1]) continue;
            const coords = m[1].trim().split(/\s+/).map(Number);
            for (let i = 0; i < coords.length; i += 2) {
              const vLat = coords[i];
              const vLon = coords[i + 1];
              if (!isNaN(vLat) && !isNaN(vLon)) {
                vertices.push([vLat, vLon]);
              }
            }
          }
          if (vertices.length > 0) return vertices;
        }
      }
    } catch (e) {
      console.warn('Error obteniendo geometría Álava:', e);
    }
    return [];
  }

  getWMSUrl() {
    return 'https://geo.araba.eus/WMS_Katastroa';
  }

  getWMSLayers() {
    return 'PartzelaHiritarrak_ParcelasUrbanas,PartzelaLandatarrak_ParcelasRusticas,Eraikinak_Edificios';
  }
}
