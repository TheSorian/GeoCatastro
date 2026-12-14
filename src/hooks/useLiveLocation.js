import { useCallback, useEffect, useState } from 'react';
import { notify } from '../design/notify';
import { headingTracker } from '../services/location/headingTracker';
import { cadastreService } from '../services/cadastre/CadastreService';

export function useLiveLocation({
  mapViewerRef,
  selectedRegion,
  changeRegion,
  fetchParcelByCoords,
  measureMode,
}) {
  const [isLiveTracking, setIsLiveTracking] = useState(false);

  const handleLocationUpdate = useCallback(
    ({ lat, lon, heading }) => {
      mapViewerRef.current?.postMessage({
        type: 'UPDATE_USER_LOCATION',
        lat,
        lon,
        heading,
        showHeading: true,
        follow: false,
      });
    },
    [mapViewerRef]
  );

  const initUserLocation = useCallback(async () => {
    try {
      const coords = await headingTracker.getCurrentPosition();
      if (coords) {
        const { latitude: lat, longitude: lon } = coords;
        const region = cadastreService.detectRegionFromCoords(lat, lon);

        if (region !== selectedRegion) {
          changeRegion(region);
        }

        mapViewerRef.current?.postMessage({
          type: 'MOVE_TO',
          lat,
          lon,
        });

        mapViewerRef.current?.postMessage({
          type: 'UPDATE_USER_LOCATION',
          lat,
          lon,
          heading: null,
          showHeading: false,
          follow: false,
        });

        if (!measureMode) {
          await fetchParcelByCoords(lat, lon, region);
        }
      }
    } catch (e) {}
  }, [mapViewerRef, selectedRegion, changeRegion, fetchParcelByCoords, measureMode]);

  const centerOnUser = useCallback(async () => {
    try {
      const hasPermission = await headingTracker.requestPermissions();
      if (!hasPermission) {
        notify('Se necesita permiso de ubicación para centrar el mapa.', 'warning', {
          title: 'Permiso requerido',
        });
        return;
      }
      const coords = await headingTracker.getCurrentPosition();
      if (coords) {
        const { latitude: lat, longitude: lon, heading } = coords;
        const region = cadastreService.detectRegionFromCoords(lat, lon);
        if (region !== selectedRegion) {
          changeRegion(region);
        }
        mapViewerRef.current?.postMessage({
          type: 'MOVE_TO',
          lat,
          lon,
        });
        mapViewerRef.current?.postMessage({
          type: 'UPDATE_USER_LOCATION',
          lat,
          lon,
          heading: isLiveTracking ? heading || 0 : null,
          showHeading: isLiveTracking,
          follow: false,
        });
      }
    } catch (e) {
      notify('No se pudo obtener tu ubicación actual.', 'error', { title: 'Error' });
    }
  }, [mapViewerRef, selectedRegion, changeRegion, isLiveTracking]);

  const toggleLiveTracking = useCallback(async () => {
    if (isLiveTracking) {
      headingTracker.stopTracking(handleLocationUpdate);
      setIsLiveTracking(false);
      const current = headingTracker.currentPosition;
      if (current) {
        mapViewerRef.current?.postMessage({
          type: 'UPDATE_USER_LOCATION',
          lat: current.latitude,
          lon: current.longitude,
          heading: null,
          showHeading: false,
          follow: false,
        });
      }
    } else {
      try {
        const hasPermission = await headingTracker.requestPermissions();
        if (!hasPermission) {
          notify(
            'Se necesita permiso de ubicación para mostrar tu posición y orientación.',
            'warning',
            {
              title: 'Permiso requerido',
            }
          );
          return;
        }

        setIsLiveTracking(true);
        headingTracker.startTracking(handleLocationUpdate);

        const current = await headingTracker.getCurrentPosition();
        if (current) {
          mapViewerRef.current?.postMessage({
            type: 'MOVE_TO',
            lat: current.latitude,
            lon: current.longitude,
          });
          mapViewerRef.current?.postMessage({
            type: 'UPDATE_USER_LOCATION',
            lat: current.latitude,
            lon: current.longitude,
            heading: current.heading || 0,
            showHeading: true,
            follow: true,
          });
        }
      } catch (e) {
        notify('No se pudo iniciar el seguimiento de ubicación.', 'error', { title: 'Error' });
        setIsLiveTracking(false);
      }
    }
  }, [isLiveTracking, handleLocationUpdate, mapViewerRef]);

  useEffect(() => {
    return () => {
      headingTracker.stopAll();
    };
  }, []);

  return {
    isLiveTracking,
    toggleLiveTracking,
    centerOnUser,
    initUserLocation,
  };
}
