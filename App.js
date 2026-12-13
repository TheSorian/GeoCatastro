import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Animated,
  PanResponder,
  Text,
  ActivityIndicator,
  StatusBar,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import * as SplashScreen from 'expo-splash-screen';

import appConfig from './app.json';
import { cadastreService } from './src/services/cadastre/CadastreService';
import { notifyIfUpdateAvailable } from './src/utils/versionChecker';
import { ThemeProvider, useAppTheme } from './src/utils/theme';
import { ToastProvider, useToast, Fab, ConfirmDialog } from './src/design';

// Hooks modulares
import { useCadastreSearch } from './src/hooks/useCadastreSearch';
import { useMeasurement } from './src/hooks/useMeasurement';
import { useLiveLocation } from './src/hooks/useLiveLocation';
import { useOfficialFicha } from './src/hooks/useOfficialFicha';

// Componentes modulares
import MapViewer from './src/components/Map/MapViewer';
import SearchBar from './src/components/Search/SearchBar';
import MeasurePanel from './src/components/Measure/MeasurePanel';
import ParcelDetailsSheet from './src/components/Cards/ParcelDetailsSheet';

// Modales
import LayersModal from './src/components/Modals/LayersModal';
import RusticSearchModal from './src/components/Modals/RusticSearchModal';
import FavoritesModal from './src/components/Modals/FavoritesModal';
import SaveFavoriteModal from './src/components/Modals/SaveFavoriteModal';
import SaveMeasurementModal from './src/components/Modals/SaveMeasurementModal';
import SavedMeasurementsModal from './src/components/Modals/SavedMeasurementsModal';
import DniModal from './src/components/Modals/DniModal';
import FichaWebViewModal from './src/components/Modals/FichaWebViewModal';
import { initObservability } from './src/services/observability/sentry';
import SettingsModal from './src/components/Modals/SettingsModal';
import RecentParcelsModal from './src/components/Modals/RecentParcelsModal';
import OnboardingOverlay from './src/components/Onboarding/OnboardingOverlay';
import CompareParcelsModal from './src/components/Modals/CompareParcelsModal';

SplashScreen.preventAutoHideAsync().catch(() => {});

function GeoCatastroApp() {
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const toast = useToast();

  // --- Estados de Capas ---
  const [showLayersModal, setShowLayersModal] = useState(false);
  const [activeBaseLayer, setActiveBaseLayer] = useState('osm');
  const [pnoaHistYear, setPnoaHistYear] = useState('PNOA2010');
  const [catastroVisible, setCatastroVisible] = useState(true);
  const [catastroOpacity, setCatastroOpacity] = useState(0.85);
  const [ignLabelsVisible, setIgnLabelsVisible] = useState(false);
  const [sigpacVisible, setSigpacVisible] = useState(false);
  const [sigpacOpacity, setSigpacOpacity] = useState(0.75);
  const [mdtVisible, setMdtVisible] = useState(false);

  // --- Modales de Favoritos, Rústica y Ajustes ---
  const [saveFavModalVisible, setSaveFavModalVisible] = useState(false);
  const [favModalVisible, setFavModalVisible] = useState(false);
  const [favModalParcel, setFavModalParcel] = useState(null);
  const [rusticModalVisible, setRusticModalVisible] = useState(false);
  const [settingsModalVisible, setSettingsModalVisible] = useState(false);
  const [showSubparcels, setShowSubparcels] = useState(false);
  const [recentModalVisible, setRecentModalVisible] = useState(false);
  const [compareVisible, setCompareVisible] = useState(false);
  const [geofenceVisible, setGeofenceVisible] = useState(false);
  const [GeofenceModalComp, setGeofenceModalComp] = useState(null);
  const [compareIds, setCompareIds] = useState([]);

  const mapViewerRef = useRef(null);
  const savedDniRef = useRef('');

  // --- Animaciones del Bottom Sheet ---
  const collapsedY = windowHeight * 0.45;
  const expandedY = 0;
  const dismissedY = windowHeight * 0.85;

  const sheetDimsRef = useRef({ collapsedY, expandedY, dismissedY });
  sheetDimsRef.current = { collapsedY, expandedY, dismissedY };

  const cardAnimY = useRef(new Animated.Value(collapsedY)).current;
  const isExpandedRef = useRef(false);

  const resetCardPosition = useCallback(() => {
    isExpandedRef.current = false;
    setShowSubparcels(false);
    Animated.spring(cardAnimY, {
      toValue: sheetDimsRef.current.collapsedY,
      useNativeDriver: true,
      bounciness: 3,
    }).start();
  }, [cardAnimY]);

  const expandCard = useCallback(() => {
    isExpandedRef.current = true;
    setShowSubparcels(true);
    Animated.spring(cardAnimY, {
      toValue: sheetDimsRef.current.expandedY,
      useNativeDriver: true,
      bounciness: 3,
    }).start();
  }, [cardAnimY]);

  const cadastre = useCadastreSearch({
    mapViewerRef,
    savedDniRef,
    onResetSheet: resetCardPosition,
  });

  const dismissCard = useCallback(() => {
    Animated.timing(cardAnimY, {
      toValue: sheetDimsRef.current.dismissedY,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      cadastre.clearSelectedParcel();
      setShowSubparcels(false);
      isExpandedRef.current = false;
      cardAnimY.setValue(sheetDimsRef.current.collapsedY);
    });
  }, [cardAnimY, cadastre]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => Math.abs(gestureState.dy) > 5,
      onPanResponderMove: (_, gestureState) => {
        const { expandedY: expY, collapsedY: colY } = sheetDimsRef.current;
        const startY = isExpandedRef.current ? expY : colY;
        let newY = startY + gestureState.dy;
        if (newY < -20) newY = -20;
        cardAnimY.setValue(newY);
      },
      onPanResponderRelease: (_, gestureState) => {
        if (!isExpandedRef.current) {
          if (gestureState.dy < -50) expandCard();
          else if (gestureState.dy > 80) dismissCard();
          else resetCardPosition();
        } else {
          if (gestureState.dy > 180) dismissCard();
          else if (gestureState.dy > 50) resetCardPosition();
          else expandCard();
        }
      },
    })
  ).current;

  const ficha = useOfficialFicha({
    selectedRegion: cadastre.selectedRegion,
    parcelDetails: cadastre.parcelDetails,
  });

  useEffect(() => {
    savedDniRef.current = ficha.savedDni;
  }, [ficha.savedDni]);

  const measurement = useMeasurement({
    mapViewerRef,
    onClearSelectedParcel: cadastre.clearSelectedParcel,
  });

  const liveLoc = useLiveLocation({
    mapViewerRef,
    selectedRegion: cadastre.selectedRegion,
    changeRegion: cadastre.changeRegion,
    fetchParcelByCoords: cadastre.fetchParcelByCoords,
    measureMode: measurement.measureMode,
  });

  const CURRENT_VERSION = appConfig.expo.version;

  useEffect(() => {
    notifyIfUpdateAvailable(CURRENT_VERSION);
    liveLoc.initUserLocation();
    SplashScreen.hideAsync().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Las alertas de finca arrastran expo-notifications y expo-task-manager.
  // Se cargan al abrir el ajuste, para que un fallo de ese módulo no tumbe el arranque.
  const openGeofence = () => {
    if (!GeofenceModalComp) {
      try {
        setGeofenceModalComp(() => require('./src/components/Modals/GeofenceModal').default);
      } catch (_error) {
        toast.show('No se han podido cargar las alertas de finca.', 'error');
        return;
      }
    }
    setGeofenceVisible(true);
  };

  // --- Control de Capas ---
  const handleSelectBaseLayer = (layerKey) => {
    setActiveBaseLayer(layerKey);
    mapViewerRef.current?.postMessage({ type: 'SET_BASE_LAYER', layer: layerKey });
  };

  const handleSelectPnoaHistYear = (year) => {
    setPnoaHistYear(year);
    mapViewerRef.current?.postMessage({ type: 'SET_PNOA_HIST_YEAR', year });
  };

  const handleToggleCatastro = (value) => {
    setCatastroVisible(value);
    mapViewerRef.current?.postMessage({ type: 'SET_CATASTRO_VISIBILITY', visible: value });
  };

  const handleSetCatastroOpacity = (opacityVal) => {
    setCatastroOpacity(opacityVal);
    mapViewerRef.current?.postMessage({ type: 'SET_CATASTRO_OPACITY', opacity: opacityVal });
  };

  const handleToggleIgnLabels = (value) => {
    setIgnLabelsVisible(value);
    mapViewerRef.current?.postMessage({ type: 'SET_IGN_LABELS_VISIBILITY', visible: value });
  };

  const handleToggleSigpac = (value) => {
    setSigpacVisible(value);
    mapViewerRef.current?.postMessage({ type: 'SET_SIGPAC_VISIBILITY', visible: value });
  };

  const handleSetSigpacOpacity = (opacityVal) => {
    setSigpacOpacity(opacityVal);
    mapViewerRef.current?.postMessage({ type: 'SET_SIGPAC_OPACITY', opacity: opacityVal });
  };

  const handleToggleMdt = (value) => {
    setMdtVisible(value);
    mapViewerRef.current?.postMessage({ type: 'SET_MDT_VISIBILITY', visible: value });
  };

  const copyToClipboard = async (text) => {
    await Clipboard.setStringAsync(String(text || ''));
    toast.show(`${text}`, 'success', { title: 'Copiado al portapapeles' });
  };

  const handleToggleCompare = useCallback((item) => {
    setCompareIds((prev) => {
      if (prev.includes(item.id)) return prev.filter((id) => id !== item.id);
      if (prev.length >= 2) return [prev[1], item.id];
      return [...prev, item.id];
    });
  }, []);

  const stackBottom = cadastre.parcelDetails
    ? windowHeight * 0.38
    : Math.max(insets.bottom + 24, 30);

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
      edges={['left', 'right']}
    >
      <StatusBar barStyle={colors.statusBarStyle} translucent backgroundColor="transparent" />

      {/* Onboarding de primera vez (una sola, se puede saltar) */}
      <OnboardingOverlay />

      {/* Confirmación de guardar una medición importada (sustituye a Alert) */}
      <ConfirmDialog
        visible={!!measurement.pendingImportedMeasurement}
        title="Archivo importado"
        message={`Se ha cargado «${measurement.pendingImportedMeasurement?.name || ''}» con ${
          measurement.pendingImportedMeasurement?.points?.length || 0
        } vértices. ¿Quieres guardarla en tus mediciones?`}
        confirmLabel="Guardar"
        cancelLabel="Solo ver en mapa"
        icon="import"
        onConfirm={measurement.confirmSaveImportedMeasurement}
        onCancel={measurement.dismissImportedMeasurement}
      />

      {/* 1. Barra Superior: Buscador O Panel de Medición */}
      {!measurement.measureMode ? (
        <SearchBar
          query={cadastre.query}
          setQuery={cadastre.setQuery}
          onSearchTextChange={cadastre.handleSearchTextChange}
          onExecuteSearch={cadastre.executeSearch}
          onClearInput={cadastre.clearInputText}
          suggestions={cadastre.suggestions}
          onSelectSuggestion={cadastre.onSelectSuggestion}
          recentSearches={cadastre.recentSearches}
          showRecent={cadastre.showRecent}
          setShowRecent={cadastre.setShowRecent}
          onRemoveRecentSearch={cadastre.removeRecentSearch}
          onClearAllRecent={cadastre.clearAllRecent}
          loading={cadastre.loading}
          selectedRegion={cadastre.selectedRegion}
          onChangeRegion={cadastre.changeRegion}
          onOpenRusticModal={() => setRusticModalVisible(true)}
          onOpenFavoritesModal={() => setFavModalVisible(true)}
          onOpenSettingsModal={() => setSettingsModalVisible(true)}
          onOpenRecentModal={() => setRecentModalVisible(true)}
        />
      ) : (
        <MeasurePanel
          measureMode={measurement.measureMode}
          startMeasureMode={measurement.startMeasureMode}
          exitMeasureMode={measurement.exitMeasureMode}
          measureStats={measurement.measureStats}
          snapEnabled={measurement.snapEnabled}
          toggleSnap={measurement.toggleSnap}
          undoMeasurePoint={measurement.undoMeasurePoint}
          clearMeasurePoints={measurement.clearMeasurePoints}
          isWalkingRecording={measurement.isWalkingRecording}
          walkMaxAccuracy={measurement.walkMaxAccuracy}
          liveGpsAccuracy={measurement.liveGpsAccuracy}
          onChangeWalkMaxAccuracy={measurement.changeWalkMaxAccuracy}
          onToggleWalkRecording={measurement.handleToggleWalkRecording}
          onOpenSaveModal={() => measurement.setSaveMeasureModalVisible(true)}
          onOpenSavedModal={() => measurement.setSavedMeasuresModalVisible(true)}
          onExportFormat={measurement.handleExportFormat}
          onImportGeo={measurement.handleImportGeo}
        />
      )}

      {/* 2. Visor de Mapas Leaflet + WMS Catastro */}
      <MapViewer
        ref={mapViewerRef}
        onMapReady={() => {
          mapViewerRef.current?.postMessage({
            type: 'SET_FAVORITES_PINS',
            visible: cadastre.showFavoritesOnMap,
            favorites: cadastre.favoritesList,
          });
        }}
        onMapClick={(lat, lon) => cadastre.fetchParcelByCoords(lat, lon)}
        onMapMoved={(lat, lon) => {
          if (lat && lon) {
            const detected = cadastreService.detectRegionFromCoords(lat, lon);
            if (detected !== cadastre.selectedRegion) {
              cadastre.changeRegion(detected);
            }
          }
        }}
        onMeasureUpdate={measurement.onMeasureUpdate}
        onMeasureTapGeoquery={measurement.onMeasureTapGeoquery}
        onFavoritePinClick={(fav) => {
          if (fav && typeof fav === 'object') {
            cadastre.handleSelectFavorite(fav);
          }
        }}
      />

      {/* 3. Botonera Flotante Lateral Derecha */}
      <View style={[styles.mapButtonsStack, { bottom: stackBottom }]}>
        <Fab
          icon="layers"
          onPress={() => setShowLayersModal(true)}
          accessibilityLabel="Abrir capas del mapa"
        />

        <Fab
          icon="measure"
          active={Boolean(measurement.measureMode)}
          onPress={() => {
            if (measurement.measureMode) measurement.exitMeasureMode();
            else measurement.startMeasureMode('distance');
          }}
          accessibilityLabel={measurement.measureMode ? 'Salir de medición' : 'Medir en el mapa'}
        />

        <Fab
          icon="crosshair"
          onPress={liveLoc.centerOnUser}
          accessibilityLabel="Centrar en mi ubicación"
        />

        <Fab
          icon={liveLoc.isLiveTracking ? 'compass' : 'gps'}
          active={liveLoc.isLiveTracking}
          onPress={liveLoc.toggleLiveTracking}
          accessibilityLabel={
            liveLoc.isLiveTracking
              ? 'Desactivar seguimiento en vivo'
              : 'Activar seguimiento en vivo'
          }
        />
      </View>

      {/* Indicador de descarga de Cédula PDF oficial */}
      {ficha.fichaLoading && (
        <View
          style={[
            styles.fichaLoadingToast,
            { backgroundColor: colors.surface, borderColor: colors.primary },
          ]}
        >
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={[styles.fichaLoadingText, { color: colors.text }]}>
            Descargando Cédula Oficial...
          </Text>
        </View>
      )}

      {/* 4. Modales de la Aplicación */}
      <LayersModal
        visible={showLayersModal}
        onClose={() => setShowLayersModal(false)}
        activeBaseLayer={activeBaseLayer}
        onSelectBaseLayer={handleSelectBaseLayer}
        pnoaHistYear={pnoaHistYear}
        onSelectPnoaHistYear={handleSelectPnoaHistYear}
        catastroVisible={catastroVisible}
        onToggleCatastro={handleToggleCatastro}
        catastroOpacity={catastroOpacity}
        onSetCatastroOpacity={handleSetCatastroOpacity}
        ignLabelsVisible={ignLabelsVisible}
        onToggleIgnLabels={handleToggleIgnLabels}
        sigpacVisible={sigpacVisible}
        onToggleSigpac={handleToggleSigpac}
        sigpacOpacity={sigpacOpacity}
        onSetSigpacOpacity={handleSetSigpacOpacity}
        mdtVisible={mdtVisible}
        onToggleMdt={handleToggleMdt}
        showFavoritesOnMap={cadastre.showFavoritesOnMap}
        onToggleFavoritesOnMap={cadastre.setShowFavoritesOnMap}
      />

      <SettingsModal
        visible={settingsModalVisible}
        onClose={() => setSettingsModalVisible(false)}
        savedDni={ficha.savedDni}
        onSaveDni={ficha.saveUserDni}
        onClearDni={ficha.removeUserDni}
        showFavoritesOnMap={cadastre.showFavoritesOnMap}
        onToggleFavoritesOnMap={cadastre.setShowFavoritesOnMap}
        appVersion={CURRENT_VERSION}
        onOpenGeofenceModal={openGeofence}
      />

      <RusticSearchModal
        visible={rusticModalVisible}
        onClose={() => setRusticModalVisible(false)}
        onSelectParcel={cadastre.handleSelectRusticParcel}
        selectedRegion={cadastre.selectedRegion}
      />

      <FavoritesModal
        visible={favModalVisible}
        onClose={() => setFavModalVisible(false)}
        onSelectFavorite={cadastre.handleSelectFavorite}
        onEditFavorite={(item) => {
          setFavModalParcel(item);
          setSaveFavModalVisible(true);
        }}
        onDataRestored={cadastre.refreshFavorites}
        compareMode={{
          enabled: true,
          selectedIds: compareIds,
          onToggle: handleToggleCompare,
          onOpenCompare: () => setCompareVisible(true),
        }}
      />

      <SaveFavoriteModal
        visible={saveFavModalVisible}
        onClose={() => setSaveFavModalVisible(false)}
        parcel={favModalParcel}
        onSave={cadastre.handleSaveFavoriteParcel}
      />

      <SaveMeasurementModal
        visible={measurement.saveMeasureModalVisible}
        onClose={() => measurement.setSaveMeasureModalVisible(false)}
        measurementData={{
          mode: measurement.measureMode,
          points: measurement.currentMeasurePoints,
          stats: measurement.measureStats,
        }}
        onSave={measurement.handleSaveActiveMeasurement}
      />

      <SavedMeasurementsModal
        visible={measurement.savedMeasuresModalVisible}
        onClose={() => measurement.setSavedMeasuresModalVisible(false)}
        onLoadMeasurement={measurement.handleLoadSavedMeasurement}
      />

      <DniModal
        visible={ficha.dniModalVisible}
        onClose={() => ficha.setDniModalVisible(false)}
        dniInput={ficha.dniInput}
        setDniInput={ficha.setDniInput}
        onSaveDni={ficha.saveUserDni}
      />

      <FichaWebViewModal
        visible={ficha.fichaWebViewVisible}
        onClose={ficha.closeFichaModal}
        title={ficha.fichaTitle}
        mode={ficha.fichaMode}
        url={ficha.fichaWebViewUrl}
        injectedJs={ficha.fichaInjectedJs}
        headers={ficha.fichaHeaders}
        accentColor={ficha.fichaAccentColor}
        pdfUrl={ficha.fichaPdfUrl}
        pdfDataUrl={ficha.fichaPdfDataUrl}
        pdfBase64={ficha.fichaPdfBase64}
        portalUrl={ficha.fichaPortalUrl}
        onSwitchToPortal={ficha.switchToPortalView}
        onSharePdf={ficha.handleSharePdf}
        onMessage={ficha.handleFichaMessage}
      />

      <RecentParcelsModal
        visible={recentModalVisible}
        onClose={() => setRecentModalVisible(false)}
        favoritesList={cadastre.favoritesList}
        onSelectParcel={(item) => {
          if (item?.lat && item?.lon) {
            cadastre.fetchParcelByCoords(item.lat, item.lon);
          }
        }}
      />

      {GeofenceModalComp ? (
        <GeofenceModalComp visible={geofenceVisible} onClose={() => setGeofenceVisible(false)} />
      ) : null}

      <CompareParcelsModal
        visible={compareVisible}
        onClose={() => setCompareVisible(false)}
        favorites={cadastre.favoritesList}
        selectedIds={compareIds}
      />

      {/* 5. Tarjeta Deslizante de Información Catastral */}
      <ParcelDetailsSheet
        parcelDetails={cadastre.parcelDetails}
        subparcels={cadastre.subparcels}
        showSubparcels={showSubparcels}
        setShowSubparcels={setShowSubparcels}
        selectedSubparcel={cadastre.selectedSubparcel}
        setSelectedSubparcel={cadastre.setSelectedSubparcel}
        selectedRegion={cadastre.selectedRegion}
        onChangeRegion={cadastre.changeRegion}
        isCurrentFavorite={cadastre.isCurrentFavorite}
        currentFavoriteData={cadastre.currentFavoriteData}
        cardAnimY={cardAnimY}
        panResponder={panResponder}
        onClose={() => {
          cadastre.clearSelectedParcel();
          resetCardPosition();
        }}
        onOpenOfficialFicha={ficha.openOfficialFicha}
        onOpenSaveFavoriteModal={(parcel) => {
          setFavModalParcel(parcel);
          setSaveFavModalVisible(true);
        }}
        onCopyToClipboard={copyToClipboard}
        onExpandCard={expandCard}
        onResetCardPosition={resetCardPosition}
      />
    </SafeAreaView>
  );
}

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch() {
    SplashScreen.hideAsync().catch(() => {});
  }

  render() {
    if (this.state.error) {
      const message =
        this.state.error.stack || this.state.error.message || String(this.state.error);
      return (
        <View style={styles.bootError}>
          <Text style={styles.bootErrorTitle}>GeoCatastro no ha podido arrancar</Text>
          <Text selectable style={styles.bootErrorBody}>
            {message}
          </Text>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  // Observabilidad opcional: no-op si no hay EXPO_PUBLIC_SENTRY_DSN.
  useEffect(() => {
    initObservability();
  }, []);

  return (
    <View style={{ flex: 1 }}>
      <AppErrorBoundary>
        <SafeAreaProvider>
          <ThemeProvider>
            <ToastProvider>
              <GeoCatastroApp />
            </ToastProvider>
          </ThemeProvider>
        </SafeAreaProvider>
      </AppErrorBoundary>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  bootError: {
    flex: 1,
    backgroundColor: '#ffffff',
    paddingHorizontal: 24,
    paddingTop: 64,
  },
  bootErrorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111111',
    marginBottom: 12,
  },
  bootErrorBody: {
    fontSize: 12,
    lineHeight: 18,
    color: '#333333',
  },
  mapButtonsStack: {
    position: 'absolute',
    right: 14,
    zIndex: 90,
    gap: 10,
    alignItems: 'center',
  },
  __unusedFloatingToolBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  __unusedFloatingToolIcon: {
    fontSize: 18,
  },
  __unusedFloatingToolLabel: {
    fontSize: 9,
    fontWeight: 'bold',
    marginTop: -2,
  },
  __unusedFloatingGpsBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  __unusedFloatingGpsIcon: {
    fontSize: 20,
  },
  __unusedFloatingGpsLabel: {
    fontSize: 9,
    fontWeight: 'bold',
    marginTop: -2,
  },
  fichaLoadingToast: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
    borderWidth: 1.5,
    zIndex: 250,
    elevation: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  fichaLoadingText: {
    fontSize: 13,
    fontWeight: 'bold',
  },
});
