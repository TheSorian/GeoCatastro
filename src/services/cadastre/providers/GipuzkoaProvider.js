import * as WebBrowser from 'expo-web-browser';
import { latLonToUtm, utmToLatLon } from '../../../utils/coordinates';
import { getGipuzkoaInjectedJs } from '../injectedScripts';
import { notify } from '../../../design/notify';

/**
 * Proveedor para el Catastro Foral de Gipuzkoa (Guipúzcoa).
 * Utiliza los servicios oficiales de b5m y la Sede de Catastro de la Diputación Foral de Gipuzkoa.
 */
export class GipuzkoaProvider {
  constructor() {
    this.wmsBase = 'https://b5m.gipuzkoa.eus/inspire/wms/gipuzkoa_wms';
  }

  async _queryGipuzkoaWMS(x, y, signal) {
    try {
      const delta = 60;
      const bbox = `${x - delta},${y - delta},${x + delta},${y + delta}`;
      const url = `${this.wmsBase}?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetFeatureInfo&LAYERS=cp.CadastralParcel&QUERY_LAYERS=cp.CadastralParcel&INFO_FORMAT=application/vnd.ogc.gml&X=50&Y=50&WIDTH=101&HEIGHT=101&SRS=EPSG:25830&BBOX=${bbox}`;

      const res = await fetch(url, signal ? { signal } : undefined);
      if (!res.ok) return null;
      const xml = await res.text();

      const refMatch = xml.match(/<NCADASTREF>([^<]+)<\/NCADASTREF>/i);
      const inspireMatch = xml.match(/<INSPIREID>([^<]+)<\/INSPIREID>/i);
      const areaMatch = xml.match(/<AREAVALUE>([^<]+)<\/AREAVALUE>/i);

      if (refMatch && refMatch[1]) {
        const refCat = refMatch[1].trim();
        const inspireId = inspireMatch ? inspireMatch[1].trim() : '';
        const areaValue = areaMatch ? Math.round(parseFloat(areaMatch[1])) : '';

        let munCode = '';
        let parCode = '';
        if (inspireId) {
          const parts = inspireId.split('-');
          if (parts.length >= 3) {
            const munPart = parts[0].split('.');
            munCode = munPart[munPart.length - 1] || '';
            parCode = parts[2] || '';
          }
        }

        return {
          refCat,
          inspireId,
          areaValue,
          munCode: parseInt(munCode, 10) || munCode || '69',
          parCode,
        };
      }
    } catch (e) {
      if (e?.name !== 'AbortError') {
        console.warn('Error consultando WMS b5m Gipuzkoa:', e);
      }
    }
    return null;
  }

  async fetchParcelByCoords(lat, lon, _userDni = '', signal) {
    try {
      const { x, y } = latLonToUtm(lat, lon, 30);
      let info = await this._queryGipuzkoaWMS(x, y, signal);

      if (!info) {
        const offsets = [
          [20, 20],
          [-20, -20],
          [20, -20],
          [-20, 20],
          [35, 0],
          [-35, 0],
          [0, 35],
          [0, -35],
        ];
        for (const [dx, dy] of offsets) {
          const pInfo = await this._queryGipuzkoaWMS(x + dx, y + dy, signal);
          if (pInfo) {
            info = pInfo;
            break;
          }
        }
      }

      if (info && info.refCat) {
        return {
          found: true,
          ref: info.refCat,
          lat,
          lon,
          munName: 'Gipuzkoa',
        };
      }
    } catch (e) {
      if (e?.name !== 'AbortError') {
        console.warn('Error en fetchParcelByCoords Gipuzkoa:', e);
      }
    }
    return { found: false, lat, lon };
  }

  async fetchFullParcelDetails(refCat, lat, lon, _userDni = '', signal) {
    try {
      let info = null;
      if (lat && lon) {
        const { x, y } = latLonToUtm(lat, lon, 30);
        info = await this._queryGipuzkoaWMS(x, y, signal);
      }

      const cleanRef = info?.refCat || refCat || 'Gipuzkoa';
      const parCode = info?.parCode || '';
      const munCode = String(info?.munCode || '69');
      const superficie = info?.areaValue ? `${info.areaValue} m²` : '';

      let subparcels = [];
      let mainAddress = parCode
        ? `Parcela ${parCode} (${cleanRef})`
        : `Referencia ${cleanRef} (Gipuzkoa)`;
      let sCode = '';
      let portalNum = '';

      const isRustic = cleanRef.includes('-');
      let rusticRef = cleanRef;
      if (isRustic) {
        const segs = cleanRef.split('-');
        if (segs.length === 3) {
          rusticRef = `${segs[1]}-${segs[2]}`;
        }
      }

      const fetchOpts = signal ? { signal } : {};

      if (isRustic) {
        try {
          const tooltipUrl = `https://ssl6.gipuzkoa.eus/Catastro/tooltip/rustica.aspx?id=${encodeURIComponent(
            rusticRef
          )}&idioma=esp&aytoId=${encodeURIComponent(munCode)}&herr=1`;
          const res = await fetch(tooltipUrl, {
            ...fetchOpts,
            headers: { 'User-Agent': 'Mozilla/5.0' },
          });
          let refMapaUrl = '';
          if (res.ok) {
            const html = await res.text();
            const linkMatch = html.match(/href=['"]([^'"]*refMapa\.asp[^'"]*)['"]/i);
            if (linkMatch) {
              refMapaUrl = linkMatch[1].replace(/&amp;/g, '&');
            }
          }

          if (!refMapaUrl) {
            const [pol, par] = rusticRef.split('-');
            refMapaUrl = `https://ssl7.gipuzkoa.net/OgasunaNet/Rustico/refMapa.asp?Cod_munic=${encodeURIComponent(
              munCode
            )}&poligono=${encodeURIComponent(pol)}&parcela=${encodeURIComponent(
              par
            )}&origen=unidad_grafica&Idioma=Cas`;
          }

          const cultivos = [];
          try {
            const resM = await fetch(refMapaUrl, {
              ...fetchOpts,
              headers: {
                'User-Agent': 'Mozilla/5.0',
                Referer: 'https://ssl6.gipuzkoa.eus/',
              },
            });
            if (resM.ok) {
              const htmlM = await resM.text();
              const subSecIdx = htmlM.indexOf('Datos de subParcelas');
              if (subSecIdx !== -1) {
                const subHtml = htmlM.substring(subSecIdx);
                const rows = [
                  ...subHtml.matchAll(/<tr[^>]*bgcolor="#FFFFFF"[^>]*>([\s\S]*?)<\/tr>/gi),
                ].map((m) => m[1]);
                rows.forEach((r, idx) => {
                  const cols = [...r.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) =>
                    m[1].replace(/<[^>]+>/g, '').trim()
                  );
                  if (cols.length >= 2) {
                    const cultivo = cols[0] || 'RÚSTICO';
                    const sup = cols[1] ? `${cols[1]} m²` : '';
                    cultivos.push({
                      id: `${rusticRef}-${idx + 1}`,
                      refCat: rusticRef,
                      ref20: rusticRef,
                      cargo: String(idx + 1).padStart(3, '0'),
                      address: `Polígono ${rusticRef.split('-')[0]}, Parcela ${rusticRef.split('-')[1]}`,
                      interior: `Subparcela ${idx + 1} (${sup} · ${cultivo})`,
                      superficie: sup,
                      uso: cultivo,
                      muni: munCode,
                      prov: 'Gipuzkoa',
                      del: '20',
                      mun: munCode,
                      parCode: rusticRef,
                      polCode: rusticRef.split('-')[0] || '',
                      subareaCode: String(idx + 1),
                    });
                  }
                });
              }
            }
          } catch (errM) {
            if (errM?.name !== 'AbortError') {
              console.warn('Error en refMapa rústica:', errM);
            }
          }

          const [pol, par] = rusticRef.split('-');
          mainAddress = `Polígono ${pol}, Parcela ${par}`;
          if (cultivos.length > 0) {
            subparcels = cultivos;
          }
        } catch (errRustic) {
          if (errRustic?.name !== 'AbortError') {
            console.warn('Error obteniendo desglose rústico Gipuzkoa:', errRustic);
          }
        }
      } else {
        try {
          const tooltipUrl = `https://ssl6.gipuzkoa.eus/Catastro/tooltip/urbana.aspx?id=${encodeURIComponent(
            cleanRef
          )}&idioma=esp&aytoId=${encodeURIComponent(munCode)}&herr=1`;
          const res = await fetch(tooltipUrl, {
            ...fetchOpts,
            headers: { 'User-Agent': 'Mozilla/5.0' },
          });
          sCode = '0001';
          portalNum = '001';
          let streetName = '';

          if (res.ok) {
            const html = await res.text();
            const linkMatch = html.match(/href=['"][^'"]*refMapa\.asp\?([^'"]+)['"]/i);
            if (linkMatch) {
              const rawParams = linkMatch[1].replace(/&amp;/g, '&');
              const qMatchCalle = rawParams.match(/Calle=([^&]+)/i);
              const qMatchPortal = rawParams.match(/Portal=([^&]+)/i);
              if (qMatchCalle) sCode = qMatchCalle[1];
              if (qMatchPortal) portalNum = qMatchPortal[1];
            }
            const rowMatch = html.match(/<tr[^>]*class="textGrid"[^>]*>([\s\S]*?)<\/tr>/i);
            if (rowMatch) {
              const cols = [...rowMatch[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) =>
                m[1].replace(/<[^>]+>/g, '').trim()
              );
              if (cols[0]) streetName = cols[0];
            }

            const refMapaUrl = `https://ssl7.gipuzkoa.net/OgasunaNet/Catastro/refMapa.asp?Municipio=${encodeURIComponent(
              munCode
            )}&RefCatastral=${encodeURIComponent(cleanRef)}&Calle=${encodeURIComponent(
              sCode
            )}&Portal=${encodeURIComponent(portalNum)}&Idioma=Cas`;
            const resM = await fetch(refMapaUrl, {
              ...fetchOpts,
              headers: {
                'User-Agent': 'Mozilla/5.0',
                Referer: 'https://ssl6.gipuzkoa.eus/',
              },
            });

            if (resM.ok) {
              const htmlM = await resM.text();
              const fincasMatches = [
                ...htmlM.matchAll(/<tr[^>]*bgcolor="#FFFFFF"[^>]*>([\s\S]*?)<\/tr>/gi),
              ].map((m) => m[1]);
              if (fincasMatches.length > 0) {
                const cleanPortal = portalNum.replace(/^0+/, '');
                if (streetName) {
                  mainAddress = `C/ ${streetName} ${cleanPortal}`.trim();
                }

                subparcels = fincasMatches.map((rowHtml, idx) => {
                  const fnMatch = rowHtml.match(/EnviarDatosFinca\('([^']+)',\s*'([^']+)'\)/i);
                  const cols = [...rowHtml.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) =>
                    m[1]
                      .replace(/<[^>]+>/g, '')
                      .replace(/&nbsp;/g, ' ')
                      .trim()
                  );
                  const fincaId = fnMatch
                    ? fnMatch[1]
                    : cols[0]
                      ? cols[0].split(' ')[0]
                      : `${cleanRef}-${idx + 1}`;
                  const digito = fnMatch
                    ? fnMatch[2]
                    : cols[0] && cols[0].split(' ')[1]
                      ? cols[0].split(' ')[1]
                      : '';
                  const esc = cols[1] && cols[1] !== '-' ? `Esc. ${cols[1]}` : '';
                  const planta = cols[2] && cols[2] !== '-' ? `Planta ${cols[2]}` : '';
                  const mano = cols[3] && cols[3] !== '-' ? `Mano ${cols[3]}` : '';
                  const destino = cols[4] || 'INMUEBLE';
                  const sup = cols[5] ? `${cols[5]} m²` : '';

                  const doorParts = [planta, mano, esc].filter(Boolean).join(' - ');
                  const interior = doorParts
                    ? `${doorParts} (${sup} · ${destino})`
                    : `Finca ${fincaId} ${digito} (${sup} · ${destino})`;
                  const addr = streetName
                    ? `C/ ${streetName} ${cleanPortal}`
                    : `Parcela ${cleanRef}`;

                  return {
                    id: `${fincaId}${digito ? `-${digito}` : ''}`,
                    refCat: cleanRef,
                    ref20: `${fincaId}${digito ? ` ${digito}` : ''}`,
                    fincaId,
                    codDigito: digito,
                    sCode,
                    portalNum,
                    cargo: String(idx + 1).padStart(3, '0'),
                    address: addr,
                    interior,
                    superficie: sup,
                    uso: destino,
                    muni: munCode,
                    prov: 'Gipuzkoa',
                    del: '20',
                    mun: munCode,
                    parCode: cleanRef,
                    polCode: '',
                    subareaCode: String(idx + 1),
                  };
                });
              }
            }
          }
        } catch (errScrap) {
          if (errScrap?.name !== 'AbortError') {
            console.warn('Error obteniendo desglose Gipuzkoa:', errScrap);
          }
        }
      }

      if (subparcels.length === 0) {
        const fallbackRef = isRustic ? rusticRef : cleanRef;
        subparcels = [
          {
            id: fallbackRef,
            ref20: fallbackRef,
            cargo: '001',
            address: mainAddress,
            interior: isRustic ? `Parcela Rústica ${fallbackRef}` : 'Parcela / Inmueble Único',
            muni: munCode,
            prov: 'Gipuzkoa',
            del: '20',
            mun: munCode,
            parCode: fallbackRef,
            polCode: isRustic ? fallbackRef.split('-')[0] || '' : '',
            subareaCode: '1',
          },
        ];
      }

      const first = subparcels[0] || {};
      const singleUnit = subparcels.length === 1;

      return {
        parcelDetails: {
          refCat: cleanRef,
          ref20: singleUnit ? first.ref20 || cleanRef : cleanRef,
          lat,
          lon,
          address: mainAddress,
          count: subparcels.length,
          del: '20',
          mun: munCode,
          parCode,
          sCode,
          portalNum,
          fincaId: singleUnit ? first.fincaId || '' : '',
          codDigito: singleUnit ? first.codDigito || '' : '',
          superficie: superficie || (singleUnit ? first.superficie || '' : ''),
          uso: singleUnit ? first.uso || '' : isRustic ? 'RÚSTICO' : '',
          noExactBuilding: false,
        },
        subparcels,
      };
    } catch (e) {
      if (e?.name !== 'AbortError') {
        console.warn('Error en fetchFullParcelDetails Gipuzkoa:', e);
      }
    }

    return {
      parcelDetails: {
        refCat: refCat || 'Gipuzkoa',
        ref20: refCat || 'Gipuzkoa',
        lat,
        lon,
        address: 'Ubicación Seleccionada (Gipuzkoa)',
        count: 1,
        del: '20',
        mun: '69',
        noExactBuilding: false,
      },
      subparcels: [{ id: refCat, ref20: refCat, interior: 'Parcela', address: 'Gipuzkoa' }],
    };
  }

  /**
   * Configuración unificada para abrir el visor de Ficha Oficial de Gipuzkoa.
   */
  getFichaConfig(item, parcelDetails) {
    const clean = String(item?.ref20 || item?.refCat || '').replace(/\s+/g, '');
    const munCode = item?.mun || parcelDetails?.mun || '69';
    const fincaId = String(item?.fincaId || parcelDetails?.fincaId || '').trim();
    const codDigito = String(item?.codDigito || parcelDetails?.codDigito || '').trim();
    const sCode = item?.sCode || parcelDetails?.sCode || '';
    const portalNum = item?.portalNum || parcelDetails?.portalNum || '';
    let targetRef = item?.refCat || parcelDetails?.refCat || clean;

    const isRustic = targetRef.includes('-');
    if (isRustic) {
      const segs = targetRef.split('-');
      if (segs.length === 3) {
        targetRef = `${segs[1]}-${segs[2]}`;
      }
    }

    const title = item?.interior
      ? isRustic
        ? `Rústica · ${targetRef}`
        : `Finca · ${item.interior.split('(')[0].trim()}`
      : item?.address || (isRustic ? `Parcela Rústica ${targetRef}` : 'Ficha Catastral · Gipuzkoa');

    let finalUrl = '';
    if (fincaId && sCode && portalNum) {
      if (isRustic) {
        const [pol, par] = targetRef.split('-');
        finalUrl = `https://ssl7.gipuzkoa.net/OgasunaNet/Rustico/refMapa.asp?Cod_munic=${encodeURIComponent(
          munCode
        )}&poligono=${encodeURIComponent(pol || '01')}&parcela=${encodeURIComponent(
          par || '001'
        )}&origen=unidad_grafica&Idioma=Cas`;
      } else {
        finalUrl = `https://ssl7.gipuzkoa.net/OgasunaNet/Catastro/refMapa.asp?Municipio=${encodeURIComponent(
          munCode
        )}&RefCatastral=${encodeURIComponent(targetRef)}&Calle=${encodeURIComponent(
          sCode
        )}&Portal=${encodeURIComponent(portalNum)}&Idioma=Cas`;
      }
    } else {
      const pageType = isRustic ? 'rustica' : 'urbana';
      finalUrl = `https://ssl6.gipuzkoa.eus/Catastro/tooltip/${pageType}.aspx?id=${encodeURIComponent(
        targetRef
      )}&idioma=esp&aytoId=${encodeURIComponent(munCode)}&herr=1`;
    }

    return {
      mode: 'web',
      url: finalUrl,
      injectedJs: getGipuzkoaInjectedJs(fincaId, codDigito),
      title,
      accentColor: '#0055a5',
      headers: {
        Referer: 'https://ssl6.gipuzkoa.eus/',
      },
    };
  }

  async openOfficialFicha(refCat, _delCode, munCode) {
    try {
      const ayto = parseInt(munCode, 10) || '69';
      let clean = String(refCat || '').trim();
      const isRustic = clean.includes('-');
      if (isRustic) {
        const segs = clean.split('-');
        if (segs.length === 3) {
          clean = `${segs[1]}-${segs[2]}`;
        }
      }
      const pageType = isRustic ? 'rustica' : 'urbana';
      const url = `https://ssl6.gipuzkoa.eus/Catastro/tooltip/${pageType}.aspx?id=${encodeURIComponent(
        clean
      )}&idioma=esp&aytoId=${encodeURIComponent(ayto)}&herr=1`;
      await WebBrowser.openBrowserAsync(url, {
        toolbarColor: '#0055a5',
        controlsColor: '#ffffff',
        showTitle: true,
      });
    } catch (e) {
      notify('No se pudo abrir la Ficha de Gipuzkoa.', 'error', { title: 'Error' });
    }
  }

  /**
   * Devuelve vértices normalizados [[lat, lon], ...].
   */
  async fetchParcelGeometry(_refCat, lat, lon) {
    if (!lat || !lon) return [];
    try {
      const { x, y } = latLonToUtm(lat, lon, 30);
      const url = `https://b5m.gipuzkoa.eus/api/2.0/topoquery2?coors=${x},${y}&lang=es`;
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!res.ok) return [];
      const json = await res.json();
      for (const f of json.features || []) {
        if (f.geometry && f.geometry.coordinates) {
          let rings = f.geometry.coordinates;
          if (f.geometry.type === 'MultiPolygon') rings = rings[0];
          const outerRing = rings[0];
          return outerRing
            .map((pt) => utmToLatLon(pt[0], pt[1], 30))
            .filter(Boolean)
            .map((ll) => [ll.lat, ll.lon]);
        }
      }
    } catch (e) {
      console.warn('Error obteniendo geometría Gipuzkoa:', e);
    }
    return [];
  }

  async getCoordsFromRC(rc) {
    try {
      const url = `https://b5m.gipuzkoa.eus/api/2.0/toposearch2?q=${encodeURIComponent(rc)}&lang=es`;
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!res.ok) return { found: false };
      const json = await res.json();
      const docs = json?.response?.docs || [];
      if (docs.length > 0 && docs[0].lat && docs[0].lon) {
        return {
          found: true,
          lat: parseFloat(docs[0].lat),
          lon: parseFloat(docs[0].lon),
          address: docs[0].display_name,
        };
      }
    } catch (e) {}
    return { found: false };
  }

  getWMSUrl() {
    return 'https://b5m.gipuzkoa.eus/inspire/wms/gipuzkoa_wms';
  }

  getWMSLayers() {
    return 'cp.CadastralParcel,bu.building,ad.Address';
  }
}
