import React, { useState } from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatDistance, formatArea } from '../../utils/formatters';
import { useAppTheme } from '../../utils/theme';

const ACCURACY_THRESHOLDS = [8, 15, 25];

const EXPORT_FORMATS = [
  { key: 'kml', label: 'KML' },
  { key: 'geojson', label: 'GeoJSON' },
  { key: 'gpx', label: 'GPX' },
  { key: 'gml', label: 'GML INSPIRE' },
];

const MeasurePanel = ({
  measureMode,
  startMeasureMode,
  exitMeasureMode,
  measureStats,
  snapEnabled,
  toggleSnap,
  undoMeasurePoint,
  clearMeasurePoints,
  isWalkingRecording = false,
  walkMaxAccuracy = 12,
  liveGpsAccuracy = null,
  onChangeWalkMaxAccuracy,
  onToggleWalkRecording,
  onOpenSaveModal,
  onOpenSavedModal,
  onExportFormat,
  onImportGeo,
}) => {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const [showExportPicker, setShowExportPicker] = useState(false);

  const hasPoints = (measureStats?.pointsCount || 0) > 0;

  return (
    <View
      style={[
        styles.measurePanel,
        {
          top: Math.max(insets.top + 8, 12),
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: colors.mode === 'contrast' ? 1.5 : 0,
        },
      ]}
    >
      <View style={styles.measureTabsRow}>
        <TouchableOpacity
          style={[
            styles.measureTab,
            { backgroundColor: colors.surfaceAlt },
            measureMode === 'distance' && {
              backgroundColor: colors.primaryBg,
              borderWidth: 1,
              borderColor: colors.primary,
            },
          ]}
          onPress={() => startMeasureMode('distance')}
        >
          <Text
            style={[
              styles.measureTabText,
              { color: colors.textSecondary },
              measureMode === 'distance' && { color: colors.primary, fontWeight: 'bold' },
            ]}
          >
            📏 Distancia
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.measureTab,
            { backgroundColor: colors.surfaceAlt },
            measureMode === 'area' && {
              backgroundColor: colors.primaryBg,
              borderWidth: 1,
              borderColor: colors.primary,
            },
          ]}
          onPress={() => startMeasureMode('area')}
        >
          <Text
            style={[
              styles.measureTabText,
              { color: colors.textSecondary },
              measureMode === 'area' && { color: colors.primary, fontWeight: 'bold' },
            ]}
          >
            📐 Área y Perímetro
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.measureExitBtn,
            { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
          ]}
          onPress={exitMeasureMode}
        >
          <Text style={[styles.measureExitBtnText, { color: colors.danger }]}>✕ Salir</Text>
        </TouchableOpacity>
      </View>

      <View
        style={[
          styles.measureDisplayBox,
          { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
        ]}
      >
        {measureMode === 'distance' ? (
          <View>
            <Text style={[styles.measureMainValue, { color: colors.primary }]}>
              📏 {formatDistance(measureStats.distance)}
            </Text>
            <Text style={[styles.measureSubText, { color: colors.textSecondary }]}>
              {measureStats.pointsCount === 0
                ? 'Toca en el mapa o pulsa "Caminar" para medir'
                : `${measureStats.pointsCount} vértice(s) · Arrastra los puntos para ajustar`}
            </Text>
          </View>
        ) : (
          <View>
            <Text style={[styles.measureMainValue, { color: colors.primary }]}>
              📐 {formatArea(measureStats.area)}
            </Text>
            <Text style={[styles.measureSubText, { color: colors.textSecondary }]}>
              {measureStats.pointsCount < 3
                ? 'Toca al menos 3 puntos en el mapa para cerrar el polígono'
                : `Perímetro: ${formatDistance(measureStats.perimeter)} | ${measureStats.pointsCount} vértices`}
            </Text>
          </View>
        )}

        {isWalkingRecording && (
          <View style={styles.walkStatusContainer}>
            <View
              style={[
                styles.walkingBadge,
                { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
              ]}
            >
              <Text style={[styles.walkingBadgeText, { color: colors.danger }]}>
                🚶‍♂️ Grabando GPS ·{' '}
                {liveGpsAccuracy !== null ? `±${liveGpsAccuracy} m` : 'Buscando señal...'}
              </Text>
            </View>
            <View style={styles.thresholdRow}>
              <Text style={[styles.thresholdLabel, { color: colors.textMuted }]}>Umbral máx:</Text>
              {ACCURACY_THRESHOLDS.map((val) => {
                const active = walkMaxAccuracy === val;
                return (
                  <TouchableOpacity
                    key={val}
                    style={[
                      styles.thresholdPill,
                      { backgroundColor: colors.border },
                      active && { backgroundColor: colors.primary },
                    ]}
                    onPress={() => onChangeWalkMaxAccuracy?.(val)}
                  >
                    <Text
                      style={[
                        styles.thresholdPillText,
                        { color: colors.textSecondary },
                        active && { color: colors.primaryText, fontWeight: 'bold' },
                      ]}
                    >
                      {val}m
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {!isWalkingRecording && measureStats.snapped && (
          <View
            style={[
              styles.snapBadge,
              { backgroundColor: colors.successBg, borderColor: colors.successBorder },
            ]}
          >
            <Text style={[styles.snapBadgeText, { color: colors.success }]}>
              🧲 Vértice ajustado a esquina oficial
            </Text>
          </View>
        )}
      </View>

      {/* Fila 1 de Acciones */}
      <View style={styles.measureActionsRow}>
        <TouchableOpacity
          style={[
            styles.measureActionBtn,
            isWalkingRecording
              ? { backgroundColor: colors.danger, borderColor: colors.danger }
              : { backgroundColor: colors.successBg, borderColor: colors.successBorder },
          ]}
          onPress={onToggleWalkRecording}
        >
          <Text
            style={[
              styles.measureActionBtnText,
              { color: isWalkingRecording ? '#fff' : colors.success, fontWeight: 'bold' },
            ]}
          >
            {isWalkingRecording ? '⏹️ Detener' : '🚶‍♂️ Caminar'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.measureActionBtn,
            { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
            !hasPoints && styles.btnDisabled,
          ]}
          onPress={undoMeasurePoint}
          disabled={!hasPoints || isWalkingRecording}
        >
          <Text style={[styles.measureActionBtnText, { color: colors.text }]}>↩ Deshacer</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.measureActionBtn,
            snapEnabled
              ? { backgroundColor: colors.successBg, borderColor: colors.successBorder }
              : { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
          ]}
          onPress={toggleSnap}
        >
          <Text
            style={[
              styles.measureActionBtnText,
              { color: snapEnabled ? colors.success : colors.textSecondary },
              snapEnabled && { fontWeight: 'bold' },
            ]}
          >
            {snapEnabled ? '🧲 Imán: SÍ' : '🧲 Imán: NO'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.measureActionBtn,
            { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
            !hasPoints && styles.btnDisabled,
          ]}
          onPress={clearMeasurePoints}
          disabled={!hasPoints || isWalkingRecording}
        >
          <Text style={[styles.measureActionBtnText, { color: colors.danger }]}>🗑 Limpiar</Text>
        </TouchableOpacity>
      </View>

      {/* Fila 2 de Acciones */}
      <View style={[styles.measureActionsRow, { marginTop: 6 }]}>
        <TouchableOpacity
          style={[
            styles.measureToolBtn,
            { backgroundColor: colors.primary, borderColor: colors.primary },
            !hasPoints && styles.btnDisabled,
          ]}
          onPress={onOpenSaveModal}
          disabled={!hasPoints || isWalkingRecording}
        >
          <Text style={[styles.measureToolBtnTextPrimary, { color: colors.primaryText }]}>
            💾 Guardar
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.measureToolBtn,
            { backgroundColor: colors.primaryBg, borderColor: colors.primaryBorder },
          ]}
          onPress={onOpenSavedModal}
          disabled={isWalkingRecording}
        >
          <Text style={[styles.measureToolBtnText, { color: colors.primary }]}>📂 Historial</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.measureToolBtn,
            { backgroundColor: colors.primaryBg, borderColor: colors.primaryBorder },
            !hasPoints && styles.btnDisabled,
          ]}
          onPress={() => setShowExportPicker((v) => !v)}
          disabled={!hasPoints || isWalkingRecording}
        >
          <Text style={[styles.measureToolBtnText, { color: colors.primary }]}>📤 Exportar</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.measureToolBtn,
            { backgroundColor: colors.primaryBg, borderColor: colors.primaryBorder },
          ]}
          onPress={onImportGeo}
          disabled={isWalkingRecording}
        >
          <Text style={[styles.measureToolBtnText, { color: colors.primary }]}>📥 Importar</Text>
        </TouchableOpacity>
      </View>

      {/* Selector multi-formato inline (KML, GeoJSON, GPX, GML INSPIRE) */}
      {showExportPicker && hasPoints && (
        <View
          style={[
            styles.exportFormatRow,
            { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
          ]}
        >
          {EXPORT_FORMATS.map((fmt) => (
            <TouchableOpacity
              key={fmt.key}
              style={[
                styles.exportFormatPill,
                { backgroundColor: colors.primaryBg, borderColor: colors.primaryBorder },
              ]}
              onPress={() => {
                setShowExportPicker(false);
                onExportFormat?.(fmt.key);
              }}
            >
              <Text style={[styles.exportFormatText, { color: colors.primary }]}>{fmt.label}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={styles.exportFormatClose}
            onPress={() => setShowExportPicker(false)}
          >
            <Text style={{ color: colors.textMuted, fontWeight: 'bold', fontSize: 12 }}>✕</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  measurePanel: {
    position: 'absolute',
    left: 14,
    right: 14,
    padding: 12,
    borderRadius: 14,
    zIndex: 100,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  measureTabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 6,
  },
  measureTab: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
  },
  measureTabText: {
    fontSize: 12,
    fontWeight: '600',
  },
  measureExitBtn: {
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  measureExitBtnText: {
    fontWeight: 'bold',
    fontSize: 12,
  },
  measureDisplayBox: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    alignItems: 'center',
    marginVertical: 4,
  },
  measureMainValue: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  measureSubText: {
    fontSize: 11,
    marginTop: 3,
    textAlign: 'center',
  },
  walkStatusContainer: {
    alignItems: 'center',
    marginTop: 6,
    gap: 5,
  },
  walkingBadge: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  walkingBadgeText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  thresholdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  thresholdLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  thresholdPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  thresholdPillText: {
    fontSize: 10,
  },
  snapBadge: {
    marginTop: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  snapBadgeText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  measureActionsRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  measureActionBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
    borderWidth: 1,
  },
  measureActionBtnText: {
    fontSize: 11,
    fontWeight: '600',
  },
  measureToolBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
    borderWidth: 1,
  },
  measureToolBtnText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  measureToolBtnTextPrimary: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  btnDisabled: {
    opacity: 0.4,
  },
  exportFormatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    padding: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  exportFormatPill: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
  },
  exportFormatText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  exportFormatClose: {
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
});

export default MeasurePanel;
