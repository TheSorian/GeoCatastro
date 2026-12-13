import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Keyboard } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { addVisitedParcel } from '../services/storage/visitedParcelsStorage';
import { cadastreService } from '../services/cadastre/CadastreService';
import { getFavorites, saveFavorite } from '../services/storage/favoritesStorage';

const RECENT_SEARCHES_STORAGE_KEY = '@catastro_recent_searches_v1';

export function useCadastreSearch({
  mapViewerRef,
  savedDni = '',
  savedDniRef = null,
  onResetSheet,
}) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [recentSearches, setRecentSearches] = useState([]);
  const [showRecent, setShowRecent] = useState(false);
  const [loading, setLoading] = useState(false);

  const [selectedParcel, setSelectedParcel] = useState(null);
  const [parcelDetails, setParcelDetails] = useState(null);
  const [subparcels, setSubparcels] = useState([]);
  const [selectedSubparcel, setSelectedSubparcel] = useState(null);
  const [selectedRegion, setSelectedRegion] = useState('ES');
  const [subparcelFilter, setSubparcelFilter] = useState('');

  const [favoritesList, setFavoritesList] = useState([]);
  const [showFavoritesOnMap, setShowFavoritesOnMap] = useState(true);

  const typingTimer = useRef(null);
  const abortControllerRef = useRef(null);

  const refreshFavorites = useCallback(async () => {
    const list = await getFavorites();
    setFavoritesList(list);
    return list;
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(RECENT_SEARCHES_STORAGE_KEY)
      .then((data) => {
        if (data) setRecentSearches(JSON.parse(data));
      })
      .catch(() => {});
    refreshFavorites();
  }, [refreshFavorites]);

  // Sincronizar pines de favoritos con el visor Leaflet
  useEffect(() => {
    mapViewerRef.current?.postMessage({
      type: 'SET_FAVORITES_PINS',
      visible: showFavoritesOnMap,
      favorites: favoritesList,
    });
  }, [mapViewerRef, showFavoritesOnMap, favoritesList]);

  const currentFavoriteData = useMemo(() => {
    if (!parcelDetails || parcelDetails.noExactBuilding) return null;
    const refA = String(parcelDetails.refCat || '').trim();
    const refB = String(parcelDetails.ref20 || '').trim();
    return (
      favoritesList.find(
        (f) =>
          (refA && (f.refCat === refA || f.id === refA)) ||
          (refB && (f.ref20 === refB || f.id === refB))
      ) || null
    );
  }, [parcelDetails, favoritesList]);

  const isCurrentFavorite = !!currentFavoriteData;

  const saveRecentSearch = useCallback(
    async (text) => {
      if (!text || text.trim().length < 3) return;
      const clean = text.trim();
      try {
        let current = [...recentSearches];
        current = current.filter((item) => item.toLowerCase() !== clean.toLowerCase());
        current.unshift(clean);
        if (current.length > 8) current = current.slice(0, 8);
        setRecentSearches(current);
        await AsyncStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(current));
      } catch (e) {}
    },
    [recentSearches]
  );

  const removeRecentSearch = useCallback(
    async (textToRemove) => {
      try {
        const current = recentSearches.filter((item) => item !== textToRemove);
        setRecentSearches(current);
        await AsyncStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(current));
      } catch (e) {}
    },
    [recentSearches]
  );

  const clearAllRecent = useCallback(async () => {
    try {
      setRecentSearches([]);
      await AsyncStorage.removeItem(RECENT_SEARCHES_STORAGE_KEY);
    } catch (e) {}
  }, []);

  const changeRegion = useCallback(
    (newRegion) => {
      if (newRegion !== selectedRegion) {
        setSelectedRegion(newRegion);
        mapViewerRef.current?.postMessage({
          type: 'CHANGE_REGION',
          wmsUrl: cadastreService.getWMSUrl(newRegion),
          wmsLayers: cadastreService.getWMSLayers(newRegion),
          layerType: cadastreService.getWMSLayerType(newRegion),
        });
      }
    },
    [selectedRegion, mapViewerRef]
  );

  const clearSelectedParcel = useCallback(() => {
    setParcelDetails(null);
    mapViewerRef.current?.postMessage({ type: 'CLEAR_PARCEL_POLYGON' });
  }, [mapViewerRef]);

  const beginCancellableRequest = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;
    return controller;
  };

  const fetchFullParcelDetails = useCallback(
    async (refCat, lat, lon, regionOverride, externalController = null) => {
      const controller = externalController || beginCancellableRequest();
      const { signal } = controller;

      setLoading(true);
      setSubparcels([]);
      setSelectedSubparcel(null);
      setSubparcelFilter('');
      onResetSheet?.();

      const detectedRegion =
        lat && lon ? cadastreService.detectRegionFromCoords(lat, lon) : selectedRegion;
      const targetRegion = regionOverride || detectedRegion;

      if (targetRegion !== selectedRegion) {
        changeRegion(targetRegion);
      }

      try {
        const currentDni = savedDniRef?.current ?? savedDni;
        const data = await cadastreService.fetchFullParcelDetails(
          refCat,
          lat,
          lon,
          targetRegion,
          currentDni,
          signal
        );
        if (signal.aborted) return;

        setSubparcels(data.subparcels || []);
        const detailsWithRegion = {
          ...data.parcelDetails,
          region: targetRegion,
        };
        setParcelDetails(detailsWithRegion);
        // Historial de parcelas abiertas (solo local, best-effort)
        addVisitedParcel(detailsWithRegion).catch(() => {});

        cadastreService
          .fetchParcelGeometry(refCat, lat, lon, targetRegion)
          .then((verts) => {
            if (signal.aborted) return;
            if (verts && verts.length > 0) {
              mapViewerRef.current?.postMessage({
                type: 'REGISTER_PARCEL_VERTICES',
                vertices: verts,
              });
              mapViewerRef.current?.postMessage({
                type: 'SHOW_PARCEL_POLYGON',
                vertices: verts,
              });
            } else {
              mapViewerRef.current?.postMessage({ type: 'CLEAR_PARCEL_POLYGON' });
            }
          })
          .catch(() => {});
      } catch (err) {
        if (err?.name === 'AbortError') return;
        setParcelDetails({
          refCat,
          ref20: refCat,
          lat,
          lon,
          region: targetRegion,
          address: 'Ubicación Seleccionada',
          count: 1,
        });
      } finally {
        if (!signal.aborted) {
          setLoading(false);
        }
      }
    },
    [selectedRegion, savedDni, savedDniRef, changeRegion, mapViewerRef, onResetSheet]
  );

  const fetchParcelByCoords = useCallback(
    async (lat, lon, regionOverride) => {
      const controller = beginCancellableRequest();
      const { signal } = controller;

      setLoading(true);
      mapViewerRef.current?.postMessage({ type: 'CLEAR_PARCEL_POLYGON' });

      const detectedRegion = cadastreService.detectRegionFromCoords(lat, lon);
      const targetRegion = regionOverride || detectedRegion;

      if (targetRegion !== selectedRegion) {
        changeRegion(targetRegion);
      }

      mapViewerRef.current?.postMessage({
        type: 'MOVE_TO',
        lat,
        lon,
      });

      try {
        const currentDni = savedDniRef?.current ?? savedDni;
        const result = await cadastreService.fetchParcelByCoords(
          lat,
          lon,
          targetRegion,
          currentDni,
          signal
        );
        if (signal.aborted) return;

        if (result && result.found) {
          setSelectedParcel({ lat, lon, ref: result.ref });

          mapViewerRef.current?.postMessage({
            type: 'MOVE_TO',
            lat,
            lon,
            ref: result.ref,
          });

          await fetchFullParcelDetails(result.ref, lat, lon, targetRegion, controller);
        } else {
          setSubparcels([]);
          setParcelDetails({
            refCat: 'Sin edificio en el punto exacto',
            ref20: '',
            lat,
            lon,
            region: targetRegion,
            address:
              'Ubicación alcanzada. Toca cualquier edificio o parcela en el mapa para ver sus datos.',
            count: 0,
            noExactBuilding: true,
          });
        }
      } catch (err) {
        if (err?.name === 'AbortError') return;
        Alert.alert('Error', 'No se pudo conectar con el Catastro.');
      } finally {
        if (!signal.aborted) {
          setLoading(false);
        }
      }
    },
    [selectedRegion, savedDni, savedDniRef, changeRegion, mapViewerRef, fetchFullParcelDetails]
  );

  const handleSearchTextChange = useCallback((text) => {
    setQuery(text);
    setShowRecent(false);
    if (typingTimer.current) clearTimeout(typingTimer.current);

    if (text.length < 3) {
      setSuggestions([]);
      return;
    }

    const cleanText = text.trim().toUpperCase();
    if (cleanText.length >= 13 && !cleanText.includes(' ') && /^[A-Z0-9]+$/.test(cleanText)) {
      setSuggestions([
        {
          place_id: 'rc_direct',
          display_name: `Buscar referencia catastral: ${cleanText}`,
          isRC: true,
          rc: cleanText,
        },
      ]);
      return;
    }

    typingTimer.current = setTimeout(async () => {
      try {
        const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&singleLine=${encodeURIComponent(
          text
        )}&countryCode=ESP&maxLocations=6&outFields=*`;
        const response = await fetch(url);
        const data = await response.json();

        if (data?.candidates?.length > 0) {
          const mapped = data.candidates.map((c, idx) => {
            const attrs = c.attributes || {};
            const district = attrs.District || attrs.Neighborhood || '';
            const city = attrs.City || attrs.Subregion || '';

            let formattedTitle = c.address;
            if (district && !c.address.toLowerCase().includes(district.toLowerCase())) {
              const parts = c.address.split(',');
              if (parts.length >= 2) {
                formattedTitle = `${parts[0].trim()}, ${district} (${parts
                  .slice(1)
                  .join(',')
                  .trim()})`;
              } else {
                formattedTitle = `${c.address}, ${district}`;
              }
            }

            const fullAddrText = `${formattedTitle} ${district} ${city}`;
            const region = cadastreService.detectRegionFromCoords(
              c.location.y,
              c.location.x,
              fullAddrText
            );

            return {
              place_id: `arcgis_${idx}`,
              display_name: formattedTitle,
              lat: c.location.y,
              lon: c.location.x,
              district,
              city,
              region,
            };
          });
          setSuggestions(mapped);
        } else {
          const fallbackUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
            text
          )}&format=json&countrycodes=es&limit=5`;
          const resNom = await fetch(fallbackUrl, {
            headers: { 'User-Agent': 'GeoCatastro-App/3.2' },
          });
          if (resNom.ok) {
            const dataNom = await resNom.json();
            setSuggestions(dataNom);
          }
        }
      } catch (err) {
        console.error('Error buscando dirección:', err);
      }
    }, 350);
  }, []);

  const onSelectSuggestion = useCallback(
    async (item) => {
      Keyboard.dismiss();
      setSuggestions([]);
      setShowRecent(false);

      if (item.isRC) {
        setQuery(item.rc);
        saveRecentSearch(item.rc);
        setLoading(true);
        try {
          const result = await cadastreService.getCoordsFromRC(item.rc, selectedRegion);
          if (result && result.found) {
            setSelectedParcel({ lat: result.lat, lon: result.lon, ref: item.rc });
            mapViewerRef.current?.postMessage({
              type: 'MOVE_TO',
              lat: result.lat,
              lon: result.lon,
              ref: item.rc,
            });
            await fetchFullParcelDetails(item.rc, result.lat, result.lon, selectedRegion);
          } else {
            Alert.alert(
              'No encontrada',
              'No se encontraron coordenadas para esa Referencia Catastral.'
            );
          }
        } catch (err) {
          Alert.alert('Error', 'Fallo al consultar el Catastro.');
        } finally {
          setLoading(false);
        }
        return;
      }

      setQuery(item.display_name);
      saveRecentSearch(item.display_name);

      if (item.region && item.region !== selectedRegion) {
        changeRegion(item.region);
      }

      const lat = parseFloat(item.lat);
      const lon = parseFloat(item.lon);

      mapViewerRef.current?.postMessage({
        type: 'MOVE_TO',
        lat,
        lon,
      });

      await fetchParcelByCoords(lat, lon, item.region);
    },
    [
      selectedRegion,
      saveRecentSearch,
      mapViewerRef,
      fetchFullParcelDetails,
      changeRegion,
      fetchParcelByCoords,
    ]
  );

  const executeSearch = useCallback(() => {
    if (!query.trim()) return;
    Keyboard.dismiss();
    setShowRecent(false);
    saveRecentSearch(query);

    const clean = query.trim().toUpperCase();
    if (clean.length >= 13 && !clean.includes(' ') && /^[A-Z0-9]+$/.test(clean)) {
      onSelectSuggestion({ isRC: true, rc: clean });
      return;
    }

    const coordMatch = query.match(/^(-?\d+\.\d+)[,\s]+(-?\d+\.\d+)$/);
    if (coordMatch) {
      const lat = parseFloat(coordMatch[1]);
      const lon = parseFloat(coordMatch[2]);
      setSuggestions([]);
      fetchParcelByCoords(lat, lon);
      return;
    }

    if (suggestions.length > 0) {
      onSelectSuggestion(suggestions[0]);
    } else {
      handleSearchTextChange(query);
    }
  }, [
    query,
    saveRecentSearch,
    onSelectSuggestion,
    fetchParcelByCoords,
    suggestions,
    handleSearchTextChange,
  ]);

  const clearInputText = useCallback(() => {
    setQuery('');
    setSuggestions([]);
    setShowRecent(recentSearches.length > 0);
  }, [recentSearches.length]);

  const handleSelectFavorite = useCallback(
    async (item) => {
      const targetRef = item.ref20 || item.refCat;
      setQuery(item.customName || item.address);
      if (item.region && item.region !== selectedRegion) {
        changeRegion(item.region);
      }

      if (item.lat && item.lon) {
        mapViewerRef.current?.postMessage({
          type: 'MOVE_TO',
          lat: item.lat,
          lon: item.lon,
          ref: targetRef,
        });
        await fetchFullParcelDetails(targetRef, item.lat, item.lon, item.region || selectedRegion);
      } else {
        await onSelectSuggestion({ isRC: true, rc: targetRef });
      }
    },
    [selectedRegion, changeRegion, mapViewerRef, fetchFullParcelDetails, onSelectSuggestion]
  );

  const handleSelectRusticParcel = useCallback(
    async ({ lat, lon, ref, address }) => {
      setQuery(address || ref);
      saveRecentSearch(address || ref);

      mapViewerRef.current?.postMessage({
        type: 'MOVE_TO',
        lat,
        lon,
        ref,
      });

      await fetchFullParcelDetails(ref, lat, lon, selectedRegion);
    },
    [saveRecentSearch, mapViewerRef, fetchFullParcelDetails, selectedRegion]
  );

  const handleSaveFavoriteParcel = useCallback(
    async (parcel, customName, notes, photos) => {
      try {
        await saveFavorite(parcel, customName, notes, photos);
        await refreshFavorites();
        Alert.alert('Favorito Guardado', `"${customName}" se ha guardado en tus favoritos.`);
      } catch (e) {
        Alert.alert('Error', 'No se pudo guardar el favorito.');
      }
    },
    [refreshFavorites]
  );

  useEffect(() => {
    return () => {
      if (typingTimer.current) clearTimeout(typingTimer.current);
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
  }, []);

  return {
    query,
    setQuery,
    suggestions,
    recentSearches,
    showRecent,
    setShowRecent,
    loading,
    selectedParcel,
    parcelDetails,
    setParcelDetails,
    clearSelectedParcel,
    subparcels,
    selectedSubparcel,
    setSelectedSubparcel,
    selectedRegion,
    changeRegion,
    subparcelFilter,
    setSubparcelFilter,
    favoritesList,
    showFavoritesOnMap,
    setShowFavoritesOnMap,
    isCurrentFavorite,
    currentFavoriteData,
    refreshFavorites,
    handleSearchTextChange,
    executeSearch,
    clearInputText,
    onSelectSuggestion,
    removeRecentSearch,
    clearAllRecent,
    fetchParcelByCoords,
    fetchFullParcelDetails,
    handleSelectFavorite,
    handleSelectRusticParcel,
    handleSaveFavoriteParcel,
  };
}
