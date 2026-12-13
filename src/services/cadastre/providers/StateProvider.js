import { XMLParser } from 'fast-xml-parser';
import * as WebBrowser from 'expo-web-browser';
import { getCachedList, setCachedList } from '../../storage/cadastreCache';
import { notify } from '../../../design/notify';

/**
 * Normaliza el coeficiente de participación que devuelve el Catastro (cpt)
 * a un porcentaje legible. Suele venir como entero de 4 dígitos (p. ej. 3333).
 */
function formatCoeficiente(raw) {
  const value = Number(String(raw).replace(',', '.').trim());
  if (!Number.isFinite(value) || value <= 0) return '';
  const pct = value > 100 ? value / 100 : value;
  return `${pct.toFixed(2).replace('.', ',')} %`;
}

export class StateProvider {
  /**
   * Obtiene los detalles completos de la parcela/inmuebles (Consulta_DNPRC).
   */
  async fetchFullParcelDetails(refCat, lat, lon, _userDni = '', signal) {
    const clean14 = String(refCat || '')
      .trim()
      .substring(0, 14);
    const urlDNPRC = `https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCallejero.asmx/Consulta_DNPRC?Provincia=&Municipio=&RC=${clean14}`;
    const response = await fetch(urlDNPRC, signal ? { signal } : undefined);
    const xmlData = await response.text();

    const parser = new XMLParser({ parseTagValue: false });
    const jsonObj = parser.parse(xmlData);
    const dnp = jsonObj?.consulta_dnp;

    const parsedSubparcels = [];
    let mainAddress = '';
    let delCode = '';
    let munCode = '';
    let totalCount = 0;
    let superficie = '';
    let uso = '';
    let isRustic = false;
    let antiguedad = '';
    let coeficiente = '';
    const unidadesConstructivas = [];

    // 1. Caso Edificio con varios inmuebles / división horizontal (<lrcdnp>)
    if (dnp?.lrcdnp?.rcdnp) {
      const items = Array.isArray(dnp.lrcdnp.rcdnp) ? dnp.lrcdnp.rcdnp : [dnp.lrcdnp.rcdnp];
      totalCount = dnp?.control?.cudnp ? parseInt(dnp.control.cudnp, 10) : items.length;

      items.forEach((item, index) => {
        const rcObj = item?.rc;
        const dtObj = item?.dt;
        const debiObj = item?.debi;

        const itemDel = dtObj?.loine?.cp ? String(dtObj.loine.cp).padStart(2, '0') : '';
        const itemMun = dtObj?.cmc || dtObj?.loine?.cm ? String(dtObj.cmc || dtObj.loine.cm) : '';

        if (index === 0 && dtObj) {
          delCode = itemDel;
          munCode = itemMun;
          if (debiObj?.sfc) superficie = `${debiObj.sfc} m²`;
          if (debiObj?.luso) uso = String(debiObj.luso).trim();
          if (debiObj?.ant) antiguedad = String(debiObj.ant).trim();
          if (debiObj?.cpt) coeficiente = formatCoeficiente(debiObj.cpt);
          if (item?.cn === 'RU' || dtObj?.locs?.lors) isRustic = true;
        }

        const full20RC = rcObj
          ? `${rcObj.pc1}${rcObj.pc2}${rcObj.car}${rcObj.cc1}${rcObj.cc2}`
          : refCat;

        const dirObj = dtObj?.locs?.lous?.lourb?.dir;
        const lointObj = dtObj?.locs?.lous?.lourb?.loint;
        const rurObj = dtObj?.locs?.lors?.lorus;

        let street = dirObj
          ? `${dirObj.tv || ''} ${dirObj.nv || ''} ${dirObj.pnp || ''}`.trim()
          : '';
        if (!street && rurObj?.npa) {
          street =
            `${rurObj.npa} (Pol. ${rurObj.cpp?.cpo || ''} · Parc. ${rurObj.cpp?.cpa || ''})`.trim();
        }

        const muni = dtObj?.nm || '';
        const prov = dtObj?.np || '';
        const cp = dtObj?.locs?.lous?.lourb?.dp || '';

        const esc = lointObj?.es ? `Esc. ${lointObj.es}` : '';
        const planta = lointObj?.pt ? `Planta ${lointObj.pt}` : '';
        const puerta = lointObj?.pu ? `Puerta ${lointObj.pu}` : '';
        const lointStr = [esc, planta, puerta].filter(Boolean).join(', ');
        const itemSup = debiObj?.sfc ? `${debiObj.sfc} m²` : '';
        const itemUso = debiObj?.luso ? String(debiObj.luso).trim() : '';

        const streetPrefix = street ? `[${street}] ` : '';
        const extra = [itemSup, itemUso ? `(${itemUso})` : ''].filter(Boolean).join(' ');
        const interiorDesc =
          streetPrefix +
          [lointStr || 'Inmueble / Parcela Principal', extra].filter(Boolean).join(' · ');

        if (index === 0) {
          mainAddress = [street, muni ? `${muni}${prov ? ` (${prov})` : ''}` : '', cp]
            .filter(Boolean)
            .join(', ')
            .trim();
        }

        parsedSubparcels.push({
          id: full20RC,
          ref20: full20RC,
          cargo: rcObj?.car || `${index + 1}`,
          address: street,
          interior: interiorDesc,
          superficie: itemSup,
          uso: itemUso,
          antiguedad: debiObj?.ant ? String(debiObj.ant).trim() : '',
          coeficiente: debiObj?.cpt ? formatCoeficiente(debiObj.cpt) : '',
          isRustic: item?.cn === 'RU' || isRustic,
          muni,
          prov,
          del: itemDel || delCode,
          mun: itemMun || munCode,
        });
      });
    }
    // 2. Caso Finca de 1 solo inmueble / Chalet / Nave / Rústica (<bico>)
    else if (dnp?.bico?.bi) {
      const bi = dnp.bico.bi;
      const rcObj = bi?.idbi?.rc;
      const dtObj = bi?.dt;
      const debiObj = bi?.debi;

      delCode = dtObj?.loine?.cp ? String(dtObj.loine.cp).padStart(2, '0') : '';
      munCode = dtObj?.cmc || dtObj?.loine?.cm ? String(dtObj.cmc || dtObj.loine.cm) : '';
      totalCount = 1;
      isRustic = bi?.idbi?.cn === 'RU';
      if (debiObj?.sfc) superficie = `${debiObj.sfc} m²`;
      if (debiObj?.luso) uso = String(debiObj.luso).trim();
      if (debiObj?.ant) antiguedad = String(debiObj.ant).trim();
      if (debiObj?.cpt) coeficiente = formatCoeficiente(debiObj.cpt);

      const full20RC = rcObj
        ? `${rcObj.pc1}${rcObj.pc2}${rcObj.car}${rcObj.cc1}${rcObj.cc2}`
        : refCat;

      // Unidades constructivas (solo urbanas; en rústica de un inmueble no suele venir)
      const lconsRaw = bi?.lcons;
      const lconsList = Array.isArray(lconsRaw) ? lconsRaw : lconsRaw ? [lconsRaw] : [];
      lconsList.forEach((u, uIdx) => {
        const stl = u?.dfcons?.stl;
        const lcd = u?.lcd;
        if (!stl && !lcd) return;
        const loint = u?.dt?.lourb?.loint || {};
        const door = [
          loint.es ? `Esc. ${loint.es}` : '',
          loint.pt ? `Pl. ${loint.pt}` : '',
          loint.pu ? `Puerta ${loint.pu}` : '',
        ]
          .filter(Boolean)
          .join(', ');
        unidadesConstructivas.push({
          id: `${full20RC}_uc${uIdx + 1}`,
          uso: lcd ? String(lcd).trim() : '',
          superficie: stl ? `${stl} m²` : '',
          planta: door,
        });
      });

      const dirObj = dtObj?.locs?.lous?.lourb?.dir;
      const street = dirObj
        ? `${dirObj.tv || ''} ${dirObj.nv || ''} ${dirObj.pnp || ''}`.trim()
        : '';
      const muni = dtObj?.nm || '';
      const prov = dtObj?.np || '';
      const cp = dtObj?.locs?.lous?.lourb?.dp || '';

      mainAddress = bi?.ldt || `${street}, ${muni} (${prov}) ${cp}`.trim();
      const extra = [superficie, uso ? `(${uso})` : ''].filter(Boolean).join(' ');

      parsedSubparcels.push({
        id: full20RC,
        ref20: full20RC,
        cargo: rcObj?.car || '0001',
        address: street || mainAddress,
        interior:
          (street ? `[${street}] ` : '') +
          [isRustic ? 'Parcela Rústica' : 'Inmueble Único (Finca / Chalet)', extra]
            .filter(Boolean)
            .join(' · '),
        superficie,
        uso,
        antiguedad,
        coeficiente,
        isRustic,
        muni,
        prov,
        del: delCode,
        mun: munCode,
      });
    }

    return {
      parcelDetails: {
        refCat,
        ref20: parsedSubparcels[0]?.ref20 || refCat,
        lat,
        lon,
        address: mainAddress || 'Ubicación Catastral',
        count: totalCount,
        del: delCode,
        mun: munCode,
        superficie,
        uso,
        isRustic,
        antiguedad,
        coeficiente,
        unidadesConstructivas,
        noExactBuilding: false,
      },
      subparcels: parsedSubparcels,
    };
  }

  /**
   * Obtiene la referencia catastral (si existe) a partir de coordenadas (Consulta_RCCOOR).
   * Paraleliza los 4 desplazamientos en caso de caer fuera del polígono.
   */
  async fetchParcelByCoords(lat, lon, _userDni = '', signal) {
    const parser = new XMLParser({ parseTagValue: false });
    const fetchOpts = signal ? { signal } : undefined;

    const queryPoint = async (pLat, pLon) => {
      const url = `https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCoordenadas.asmx/Consulta_RCCOOR?SRS=EPSG:4326&Coordenada_X=${pLon}&Coordenada_Y=${pLat}`;
      const response = await fetch(url, fetchOpts);
      const xmlData = await response.text();
      const jsonObj = parser.parse(xmlData);
      return jsonObj?.consulta_coordenadas?.coordenadas?.coord?.pc || null;
    };

    let pc = await queryPoint(lat, lon);

    if (!pc) {
      const offsets = [
        [0.00008, 0.00008],
        [-0.00008, -0.00008],
        [0.00008, -0.00008],
        [-0.00008, 0.00008],
      ];
      const probeResults = await Promise.all(
        offsets.map(([dx, dy]) => queryPoint(lat + dy, lon + dx).catch(() => null))
      );
      pc = probeResults.find(Boolean) || null;
    }

    if (pc) {
      const refCatastral = `${pc.pc1}${pc.pc2}`;
      return { found: true, ref: refCatastral, lat, lon };
    }
    return { found: false, lat, lon };
  }

  async getCoordsFromRC(rc) {
    const clean14 = String(rc || '')
      .trim()
      .substring(0, 14);
    const url = `https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCoordenadas.asmx/Consulta_CPMRC?Provincia=&Municipio=&SRS=EPSG:4326&RC=${clean14}`;
    const response = await fetch(url);
    const xmlData = await response.text();
    const parser = new XMLParser({ parseTagValue: false });
    const jsonObj = parser.parse(xmlData);

    const coord = jsonObj?.consulta_coordenadas?.coordenadas?.coord;
    let xcen;
    let ycen;
    if (Array.isArray(coord)) {
      xcen = parseFloat(coord[0].geo.xcen);
      ycen = parseFloat(coord[0].geo.ycen);
    } else if (coord) {
      xcen = parseFloat(coord.geo.xcen);
      ycen = parseFloat(coord.geo.ycen);
    }

    if (xcen && ycen) {
      return { found: true, lat: ycen, lon: xcen, ref: rc };
    }
    return { found: false };
  }

  async openOfficialFicha(
    refCat,
    delCode,
    munCode,
    _parCode,
    _subareaCode,
    _polCode,
    _userDni,
    isRustic = false
  ) {
    try {
      const cleanRef = String(refCat || '').trim();
      let url = '';

      if (cleanRef.length >= 20) {
        const del = delCode ? String(delCode).padStart(2, '0') : '28';
        const mun = munCode ? String(munCode) : '900';
        const urbRus = isRustic ? 'R' : 'U';
        url = `https://www1.sedecatastro.gob.es/CYCBienInmueble/OVCConCiud.aspx?del=${del}&mun=${mun}&UrbRus=${urbRus}&RefC=${cleanRef}&Apenom=&esBice=&RCBice1=&RCBice2=&DenoBice=&from=nuevoVisor&ZV=NO&anyoZV=`;
      } else {
        url = `https://www1.sedecatastro.gob.es/Cartografia/mapa.aspx?refcat=${cleanRef}`;
      }

      await WebBrowser.openBrowserAsync(url, {
        toolbarColor: '#0066cc',
        controlsColor: '#ffffff',
        showTitle: true,
      });
    } catch (err) {
      notify('No se pudo abrir la Ficha del Catastro.', 'error', { title: 'Error' });
    }
  }

  async fetchParcelGeometry(refCat, lat, lon) {
    try {
      let clean14 = String(refCat || '')
        .trim()
        .substring(0, 14);
      if (!clean14 && lat && lon) {
        const res = await this.fetchParcelByCoords(lat, lon);
        if (res && res.found && res.ref) {
          clean14 = String(res.ref).trim().substring(0, 14);
        }
      }
      if (!clean14) return [];
      const url = `https://ovc.catastro.meh.es/INSPIRE/wfsCP.aspx?service=wfs&version=2.0.0&request=GetFeature&STOREDQUERY_ID=GetParcel&srsname=EPSG:4326&REFCAT=${clean14}`;
      const response = await fetch(url);
      const xml = await response.text();
      const matches = [...xml.matchAll(/<gml:posList[^>]*>([^<]+)<\/gml:posList>/gi)];
      if (!matches || matches.length === 0) return [];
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
      return vertices;
    } catch (e) {
      return [];
    }
  }

  async getProvincias() {
    try {
      const cached = await getCachedList('provincias_ES');
      if (cached) return cached;

      const url =
        'https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCallejero.asmx/ConsultaProvincia';
      const response = await fetch(url);
      const xmlData = await response.text();
      const parser = new XMLParser({ parseTagValue: false });
      const jsonObj = parser.parse(xmlData);
      const provs = jsonObj?.consulta_provinciero?.provinciero?.prov;
      if (!provs) return [];
      const list = Array.isArray(provs) ? provs : [provs];
      const mapped = list
        .map((p) => ({
          code: p.cpine || '',
          name: p.np || '',
        }))
        .filter((p) => p.name);

      await setCachedList('provincias_ES', mapped);
      return mapped;
    } catch (e) {
      console.warn('Error obteniendo provincias:', e);
      return [];
    }
  }

  async getMunicipios(provincia) {
    try {
      const provClean = String(provincia || '')
        .trim()
        .toUpperCase();
      if (!provClean) return [];

      const cacheKey = `municipios_ES_${provClean}`;
      const cached = await getCachedList(cacheKey);
      if (cached) return cached;

      const url = `https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCallejero.asmx/ConsultaMunicipio?Provincia=${encodeURIComponent(
        provClean
      )}&Municipio=`;
      const response = await fetch(url);
      const xmlData = await response.text();
      const parser = new XMLParser({ parseTagValue: false });
      const jsonObj = parser.parse(xmlData);
      const munis = jsonObj?.consulta_municipiero?.municipiero?.muni;
      if (!munis) return [];
      const list = Array.isArray(munis) ? munis : [munis];
      const mapped = list
        .map((m) => ({
          code: m.locat?.cmc || m.loine?.cm || '',
          name: m.nm || '',
        }))
        .filter((m) => m.name);

      await setCachedList(cacheKey, mapped);
      return mapped;
    } catch (e) {
      console.warn('Error obteniendo municipios:', e);
      return [];
    }
  }

  async fetchParcelByRustic(provincia, municipio, poligono, parcela) {
    try {
      const pPol = String(poligono).trim();
      const pPar = String(parcela).trim();
      const url = `https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCallejero.asmx/Consulta_DNPPP?Provincia=${encodeURIComponent(
        provincia
      )}&Municipio=${encodeURIComponent(municipio)}&Poligono=${pPol}&Parcela=${pPar}`;
      const response = await fetch(url);
      const xmlData = await response.text();
      const parser = new XMLParser({ parseTagValue: false });
      const jsonObj = parser.parse(xmlData);

      let fullRc = '';
      let address = '';
      const dnp = jsonObj?.consulta_dnp;

      if (dnp?.lrcdnp?.rcdnp) {
        const item = Array.isArray(dnp.lrcdnp.rcdnp) ? dnp.lrcdnp.rcdnp[0] : dnp.lrcdnp.rcdnp;
        const rcObj = item?.rc;
        if (rcObj) {
          fullRc = `${rcObj.pc1}${rcObj.pc2}${rcObj.car || ''}${rcObj.cc1 || ''}${rcObj.cc2 || ''}`;
        }
      } else if (dnp?.bico?.bi?.idbi?.rc) {
        const rcObj = dnp.bico.bi.idbi.rc;
        fullRc = `${rcObj.pc1}${rcObj.pc2}${rcObj.car || ''}${rcObj.cc1 || ''}${rcObj.cc2 || ''}`;
        address = dnp.bico.bi.ldt || '';
      }

      if (fullRc) {
        const coordsRes = await this.getCoordsFromRC(fullRc);
        if (coordsRes.found) {
          return {
            found: true,
            ref: fullRc,
            lat: coordsRes.lat,
            lon: coordsRes.lon,
            address: address || `Polígono ${pPol}, Parcela ${pPar}, ${municipio} (${provincia})`,
          };
        }
      }
    } catch (e) {
      console.warn('Error en fetchParcelByRustic StateProvider:', e);
    }
    return { found: false };
  }

  getWMSUrl() {
    return 'https://ovc.catastro.meh.es/Cartografia/WMS/ServidorWMS.aspx';
  }

  getWMSLayers() {
    return 'catastro';
  }
}
