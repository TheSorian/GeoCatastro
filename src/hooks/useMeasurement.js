import { useCallback, useEffect, useRef, useState } from 'react';
import { gpsWalkTracker } from '../services/location/gpsWalkTracker';
import { saveMeasurement } from '../services/storage/measurementsStorage';
import { exportMeasurementToFormat, importGeoFile } from '../services/export/geoExporter';
import { cadastreService } from '../services/cadastre/CadastreService';
import { buildParcelLink, getMeasurementParcelLink } from '../utils/parcelRef';
import { notify } from '../design/notify';

const INITIAL_STATS = {
  distance: 0,
  area: 0,
  perimeter: 0,
  pointsCount: 0,
  snapped: false,
};

export function useMeasurement({ mapViewerRef, onClearSelectedParcel, activeParcel = null }) {
  const [measureMode, setMeasureMode] = useState(null); // null | 'distance' | 'area'
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [measureStats, setMeasureStats] = useState(INITIAL_STATS);
  const [currentMeasurePoints, setCurrentMeasurePoints] = useState([]);
  const [isWalkingRecording, setIsWalkingRecording] = useState(false);
  const [walkMaxAccuracy, setWalkMaxAccuracy] = useState(12);
  const [liveGpsAccuracy, setLiveGpsAccuracy] = useState(null);
  const [saveMeasureModalVisible, setSaveMeasureModalVisible] = useState(false);
  const [savedMeasuresModalVisible, setSavedMeasuresModalVisible] = useState(false);
  const [pendingImportedMeasurement, setPendingImportedMeasurement] = useState(null);
  // Parcela a la que se asociarán las mediciones de esta sesión de medida.
  const [linkedParcel, setLinkedParcel] = useState(null);
  const activeParcelRef = useRef(activeParcel);

  useEffect(() => {
    activeParcelRef.current = activeParcel;
  }, [activeParcel]);

  /**
   * Captura la parcela abierta antes de que `onClearSelectedParcel` la
   * borre al entrar en modo medición. Si no hay parcela activa se
   * conserva la asociación ya capturada en esta sesión.
   */
  const captureActiveParcel = useCallback(() => {
    const link = buildParcelLink(activeParcelRef.current);
    if (link.parcelRef) setLinkedParcel(link);
  }, []);

  const startMeasureMode = useCallback(
    (mode) => {
      captureActiveParcel();
      onClearSelectedParcel?.();
      setMeasureMode(mode);
      setMeasureStats(INITIAL_STATS);
      setCurrentMeasurePoints([]);
      mapViewerRef.current?.postMessage({ type: 'SET_MEASURE_MODE', mode });
    },
    [mapViewerRef, onClearSelectedParcel, captureActiveParcel]
  );

  const exitMeasureMode = useCallback(() => {
    if (isWalkingRecording) {
      gpsWalkTracker.stopRecording();
      setIsWalkingRecording(false);
      setLiveGpsAccuracy(null);
    }
    setMeasureMode(null);
    setMeasureStats(INITIAL_STATS);
    setCurrentMeasurePoints([]);
    setLinkedParcel(null);
    mapViewerRef.current?.postMessage({ type: 'SET_MEASURE_MODE', mode: null });
  }, [isWalkingRecording, mapViewerRef]);

  const toggleSnap = useCallback(() => {
    setSnapEnabled((prev) => {
      const nextVal = !prev;
      mapViewerRef.current?.postMessage({ type: 'SET_SNAP_ENABLED', enabled: nextVal });
      return nextVal;
    });
  }, [mapViewerRef]);

  const undoMeasurePoint = useCallback(() => {
    mapViewerRef.current?.postMessage({ type: 'MEASURE_UNDO' });
  }, [mapViewerRef]);

  const clearMeasurePoints = useCallback(() => {
    if (isWalkingRecording) {
      gpsWalkTracker.stopRecording();
      setIsWalkingRecording(false);
      setLiveGpsAccuracy(null);
    }
    setMeasureStats(INITIAL_STATS);
    setCurrentMeasurePoints([]);
    mapViewerRef.current?.postMessage({ type: 'MEASURE_CLEAR' });
  }, [isWalkingRecording, mapViewerRef]);

  const changeWalkMaxAccuracy = useCallback((meters) => {
    setWalkMaxAccuracy(meters);
    gpsWalkTracker.setMaxAccuracy(meters);
  }, []);

  const handleToggleWalkRecording = useCallback(async () => {
    if (isWalkingRecording) {
      gpsWalkTracker.stopRecording();
      setIsWalkingRecording(false);
      setLiveGpsAccuracy(null);
      notify('Se han registrado los vértices del perímetro en el mapa.', 'success', {
        title: 'Caminata finalizada',
      });
    } else {
      try {
        const modeToUse = measureMode || 'area';
        if (!measureMode) {
          startMeasureMode('area');
        }
        setIsWalkingRecording(true);
        setLiveGpsAccuracy(null);
        await gpsWalkTracker.startRecording(
          ({ point }) => {
            mapViewerRef.current?.postMessage({
              type: 'APPEND_MEASURE_POINT',
              lat: point.lat,
              lon: point.lon,
              mode: modeToUse,
              follow: true,
            });
          },
          {
            maxAccuracyMeters: walkMaxAccuracy,
            onAccuracyUpdate: (acc) => {
              setLiveGpsAccuracy(acc != null ? Math.round(acc) : null);
            },
          }
        );
      } catch (err) {
        notify('No se pudo iniciar el modo caminar: ' + (err.message || err.toString()), 'error', {
          title: 'Error',
        });
        setIsWalkingRecording(false);
        setLiveGpsAccuracy(null);
      }
    }
  }, [isWalkingRecording, measureMode, startMeasureMode, mapViewerRef, walkMaxAccuracy]);

  const handleExportFormat = useCallback(
    async (format = 'kml') => {
      if (currentMeasurePoints.length === 0) {
        notify('Añade puntos en el mapa antes de exportar.', 'warning', { title: 'Sin puntos' });
        return;
      }
      await exportMeasurementToFormat(
        {
          name: 'Medición GeoCatastro',
          mode: measureMode || 'area',
          points: currentMeasurePoints,
          stats: measureStats,
          notes: '',
        },
        format
      );
    },
    [currentMeasurePoints, measureMode, measureStats]
  );

  const handleImportGeo = useCallback(async () => {
    const imported = await importGeoFile();
    if (!imported) return;

    captureActiveParcel();
    onClearSelectedParcel?.();
    setMeasureMode(imported.mode);
    setMeasureStats(imported.stats);
    setCurrentMeasurePoints(imported.points);

    mapViewerRef.current?.postMessage({
      type: 'LOAD_GEOMETRY',
      mode: imported.mode,
      points: imported.points,
    });

    notify(`Se ha cargado "${imported.name}" con ${imported.points.length} vértices.`, 'success', {
      title: 'Archivo importado',
    });
    // La pregunta de guardar se resuelve con un ConfirmDialog de la app,
    // no con un diálogo nativo.
    setPendingImportedMeasurement(imported);
  }, [mapViewerRef, onClearSelectedParcel, captureActiveParcel]);

  const confirmSaveImportedMeasurement = useCallback(async () => {
    const imported = pendingImportedMeasurement;
    setPendingImportedMeasurement(null);
    if (!imported) return;
    try {
      await saveMeasurement({ ...imported, ...linkedParcel }, imported.name, imported.notes);
      notify('Medición guardada en tu historial.', 'success', { title: 'Guardada' });
    } catch (e) {
      notify('No se pudo guardar la medición.', 'error', { title: 'Error' });
    }
  }, [pendingImportedMeasurement, linkedParcel]);

  const dismissImportedMeasurement = useCallback(() => setPendingImportedMeasurement(null), []);

  const handleSaveActiveMeasurement = useCallback(
    async (data) => {
      try {
        const link = linkedParcel || buildParcelLink(activeParcelRef.current);
        await saveMeasurement(
          {
            ...data,
            mode: measureMode,
            points: currentMeasurePoints,
            stats: measureStats,
            ...link,
          },
          data.name,
          data.notes
        );
        notify(
          link?.parcelRef
            ? 'Medición guardada y asociada a la parcela.'
            : 'Medición guardada en tu historial.',
          'success',
          { title: 'Guardada' }
        );
      } catch (e) {
        notify('No se pudo guardar la medición.', 'error', { title: 'Error' });
      }
    },
    [measureMode, currentMeasurePoints, measureStats, linkedParcel]
  );

  const handleLoadSavedMeasurement = useCallback(
    (item) => {
      onClearSelectedParcel?.();
      const link = getMeasurementParcelLink(item);
      setLinkedParcel(link.parcelRef ? link : null);
      setMeasureMode(item.mode);
      setMeasureStats(item.stats || INITIAL_STATS);
      setCurrentMeasurePoints(item.points || []);

      mapViewerRef.current?.postMessage({
        type: 'LOAD_GEOMETRY',
        mode: item.mode,
        points: item.points,
      });
    },
    [mapViewerRef, onClearSelectedParcel]
  );

  const onMeasureUpdate = useCallback((data) => {
    setMeasureStats({
      distance: data.distance || 0,
      area: data.area || 0,
      perimeter: data.perimeter || 0,
      pointsCount: data.pointsCount || 0,
      snapped: !!data.snapped,
    });
    if (data.points) {
      setCurrentMeasurePoints(data.points);
    }
  }, []);

  const onMeasureTapGeoquery = useCallback(
    (lat, lon) => {
      if (snapEnabled && lat && lon) {
        const region = cadastreService.detectRegionFromCoords(lat, lon);
        cadastreService
          .fetchParcelGeometry(null, lat, lon, region)
          .then((vertices) => {
            if (vertices && vertices.length > 0) {
              mapViewerRef.current?.postMessage({
                type: 'REGISTER_PARCEL_VERTICES',
                vertices,
              });
            }
          })
          .catch(() => {});
      }
    },
    [snapEnabled, mapViewerRef]
  );

  useEffect(() => {
    return () => {
      gpsWalkTracker.stopRecording();
    };
  }, []);

  return {
    measureMode,
    snapEnabled,
    measureStats,
    currentMeasurePoints,
    linkedParcel,
    isWalkingRecording,
    walkMaxAccuracy,
    liveGpsAccuracy,
    saveMeasureModalVisible,
    savedMeasuresModalVisible,
    setSaveMeasureModalVisible,
    setSavedMeasuresModalVisible,
    startMeasureMode,
    exitMeasureMode,
    toggleSnap,
    undoMeasurePoint,
    clearMeasurePoints,
    changeWalkMaxAccuracy,
    handleToggleWalkRecording,
    handleExportFormat,
    handleImportGeo,
    pendingImportedMeasurement,
    confirmSaveImportedMeasurement,
    dismissImportedMeasurement,
    handleSaveActiveMeasurement,
    handleLoadSavedMeasurement,
    onMeasureUpdate,
    onMeasureTapGeoquery,
  };
}
