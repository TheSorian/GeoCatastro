import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { gpsWalkTracker } from '../services/location/gpsWalkTracker';
import { saveMeasurement } from '../services/storage/measurementsStorage';
import { exportMeasurementToFormat, importGeoFile } from '../services/export/geoExporter';
import { cadastreService } from '../services/cadastre/CadastreService';

const INITIAL_STATS = {
  distance: 0,
  area: 0,
  perimeter: 0,
  pointsCount: 0,
  snapped: false,
};

export function useMeasurement({ mapViewerRef, onClearSelectedParcel }) {
  const [measureMode, setMeasureMode] = useState(null); // null | 'distance' | 'area'
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [measureStats, setMeasureStats] = useState(INITIAL_STATS);
  const [currentMeasurePoints, setCurrentMeasurePoints] = useState([]);
  const [isWalkingRecording, setIsWalkingRecording] = useState(false);
  const [walkMaxAccuracy, setWalkMaxAccuracy] = useState(12);
  const [liveGpsAccuracy, setLiveGpsAccuracy] = useState(null);
  const [saveMeasureModalVisible, setSaveMeasureModalVisible] = useState(false);
  const [savedMeasuresModalVisible, setSavedMeasuresModalVisible] = useState(false);

  const startMeasureMode = useCallback(
    (mode) => {
      onClearSelectedParcel?.();
      setMeasureMode(mode);
      setMeasureStats(INITIAL_STATS);
      setCurrentMeasurePoints([]);
      mapViewerRef.current?.postMessage({ type: 'SET_MEASURE_MODE', mode });
    },
    [mapViewerRef, onClearSelectedParcel]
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
      Alert.alert(
        'Caminata Finalizada',
        'Se han registrado los vértices del perímetro en el mapa.'
      );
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
        Alert.alert(
          'Error',
          'No se pudo iniciar el modo caminar: ' + (err.message || err.toString())
        );
        setIsWalkingRecording(false);
        setLiveGpsAccuracy(null);
      }
    }
  }, [isWalkingRecording, measureMode, startMeasureMode, mapViewerRef, walkMaxAccuracy]);

  const handleExportFormat = useCallback(
    async (format = 'kml') => {
      if (currentMeasurePoints.length === 0) {
        Alert.alert('Sin puntos', 'Añade puntos en el mapa antes de exportar.');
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

    onClearSelectedParcel?.();
    setMeasureMode(imported.mode);
    setMeasureStats(imported.stats);
    setCurrentMeasurePoints(imported.points);

    mapViewerRef.current?.postMessage({
      type: 'LOAD_GEOMETRY',
      mode: imported.mode,
      points: imported.points,
    });

    Alert.alert(
      'Archivo Importado con Éxito',
      `Se ha cargado "${imported.name}" con ${imported.points.length} vértices.\n¿Deseas guardarla en tus mediciones?`,
      [
        { text: 'Solo ver en mapa', style: 'cancel' },
        {
          text: '💾 Guardar Medición',
          onPress: () => {
            saveMeasurement(imported, imported.name, imported.notes)
              .then(() => Alert.alert('Guardada', 'Medición guardada en tu historial.'))
              .catch(() => {});
          },
        },
      ]
    );
  }, [mapViewerRef, onClearSelectedParcel]);

  const handleSaveActiveMeasurement = useCallback(
    async (data) => {
      try {
        await saveMeasurement(
          {
            ...data,
            mode: measureMode,
            points: currentMeasurePoints,
            stats: measureStats,
          },
          data.name,
          data.notes
        );
        Alert.alert('Éxito', 'Medición guardada en tu historial.');
      } catch (e) {
        Alert.alert('Error', 'No se pudo guardar la medición.');
      }
    },
    [measureMode, currentMeasurePoints, measureStats]
  );

  const handleLoadSavedMeasurement = useCallback(
    (item) => {
      onClearSelectedParcel?.();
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
    handleSaveActiveMeasurement,
    handleLoadSavedMeasurement,
    onMeasureUpdate,
    onMeasureTapGeoquery,
  };
}
