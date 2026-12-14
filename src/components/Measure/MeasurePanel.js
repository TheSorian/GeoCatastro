import React, { useState } from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatDistance, formatArea } from '../../utils/formatters';
import { useAppTheme } from '../../utils/theme';
import { Badge, Button, Chip, Icon, IconButton, SegmentedControl } from '../../design';
import { ELEVATION, RADIUS, SPACING, TYPOGRAPHY } from '../../design/tokens';

/**
 * Panel de medición. Rediseñado para leerse en campo:
 * la cifra principal manda, el resto son acciones claras con icono.
 */

const ACCURACY_THRESHOLDS = [8, 15, 25];

const EXPORT_FORMATS = [
  { key: 'kml', label: 'KML' },
  { key: 'geojson', label: 'GeoJSON' },
  { key: 'gpx', label: 'GPX' },
  { key: 'gml', label: 'GML' },
];

const MODE_OPTIONS = [
  { value: 'distance', label: 'Distancia' },
  { value: 'area', label: 'Área y perímetro' },
];

const MeasurePanel = ({
  measureMode,
  startMeasureMode,
  exitMeasureMode,
  measureStats,
  linkedParcel = null,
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

  const pointsCount = measureStats?.pointsCount || 0;
  const hasPoints = pointsCount > 0;
  const canCloseShape = pointsCount >= 3;

  const mainValue =
    measureMode === 'distance'
      ? formatDistance(measureStats?.distance)
      : formatArea(measureStats?.area);

  return (
    <View
      style={[
        styles.panel,
        ELEVATION.md,
        {
          top: Math.max(insets.top + SPACING.sm, 12),
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: colors.mode === 'contrast' ? 1.5 : StyleSheet.hairlineWidth,
        },
      ]}
    >
      {/* Modo y salida */}
      <View style={styles.topRow}>
        <SegmentedControl
          options={MODE_OPTIONS}
          value={measureMode}
          onChange={(mode) => startMeasureMode(mode)}
          style={styles.segmented}
        />
        <IconButton
          icon="close"
          variant="surface"
          color={colors.danger}
          onPress={exitMeasureMode}
          accessibilityLabel="Salir del modo medición"
        />
      </View>

      {/* Cifra principal */}
      <View
        style={[styles.display, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
      >
        <View style={styles.displayHeader}>
          <Icon
            name={measureMode === 'distance' ? 'ruler' : 'area'}
            size={18}
            color={colors.primary}
          />
          <Text style={[TYPOGRAPHY.label, { color: colors.textMuted }]}>
            {measureMode === 'distance' ? 'DISTANCIA' : 'SUPERFICIE'}
          </Text>
        </View>
        <Text style={[styles.mainValue, { color: colors.primary }]}>{mainValue}</Text>
        <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
          {measureMode === 'distance'
            ? pointsCount === 0
              ? 'Toca el mapa o usa «Caminar» para empezar'
              : `${pointsCount} vértice(s) · arrastra los puntos para ajustar`
            : canCloseShape
              ? `Perímetro ${formatDistance(measureStats?.perimeter)} · ${pointsCount} vértices`
              : 'Necesitas al menos 3 puntos para cerrar el polígono'}
        </Text>

        <View style={styles.badgeRow}>
          {!!linkedParcel?.parcelRef && (
            <Badge
              tone="primary"
              icon="pin"
              label={`Se guardará en ${linkedParcel.parcelName || linkedParcel.parcelRef}`}
            />
          )}
          {isWalkingRecording && (
            <Badge
              tone="danger"
              icon="walk"
              label={`Grabando · ${liveGpsAccuracy !== null ? `±${liveGpsAccuracy} m` : 'sin señal'}`}
            />
          )}
          {!isWalkingRecording && measureStats?.snapped && (
            <Badge tone="success" icon="snap" label="Ajustado a esquina oficial" />
          )}
        </View>

        {isWalkingRecording && (
          <View style={styles.thresholdRow}>
            <Text style={[TYPOGRAPHY.label, { color: colors.textMuted }]}>PRECISIÓN MÁXIMA</Text>
            <View style={styles.thresholdChips}>
              {ACCURACY_THRESHOLDS.map((val) => (
                <Chip
                  key={val}
                  label={`${val} m`}
                  active={walkMaxAccuracy === val}
                  onPress={() => onChangeWalkMaxAccuracy?.(val)}
                  accessibilityLabel={`Umbral de precisión ${val} metros`}
                />
              ))}
            </View>
          </View>
        )}
      </View>

      {/* Acciones principales */}
      <View style={styles.actionsRow}>
        <Button
          title={isWalkingRecording ? 'Detener' : 'Caminar'}
          icon={isWalkingRecording ? 'check' : 'walk'}
          variant={isWalkingRecording ? 'danger' : 'secondary'}
          onPress={onToggleWalkRecording}
          style={styles.flex}
        />
        <IconButton
          icon="undo"
          onPress={undoMeasurePoint}
          disabled={!hasPoints || isWalkingRecording}
          accessibilityLabel="Deshacer último punto"
        />
        <IconButton
          icon="snap"
          active={snapEnabled}
          onPress={toggleSnap}
          accessibilityLabel={
            snapEnabled ? 'Desactivar imán de vértices' : 'Activar imán de vértices'
          }
        />
        <IconButton
          icon="delete"
          color={colors.danger}
          onPress={clearMeasurePoints}
          disabled={!hasPoints || isWalkingRecording}
          accessibilityLabel="Limpiar medición"
        />
      </View>

      {/* Guardar / historial / exportar / importar */}
      <View style={styles.secondaryRow}>
        <Button
          title="Guardar"
          icon="save"
          size="sm"
          onPress={onOpenSaveModal}
          disabled={!hasPoints || isWalkingRecording}
          style={[styles.flex, styles.compactBtn]}
          textStyle={styles.compactBtnText}
        />
        <Button
          title="Historial"
          icon="history"
          size="sm"
          variant="secondary"
          onPress={onOpenSavedModal}
          disabled={isWalkingRecording}
          style={[styles.flex, styles.compactBtn]}
          textStyle={styles.compactBtnText}
        />
        <Button
          title="Exportar"
          icon="export"
          size="sm"
          variant="secondary"
          onPress={() => setShowExportPicker((v) => !v)}
          disabled={!hasPoints || isWalkingRecording}
          style={[styles.flex, styles.compactBtn]}
          textStyle={styles.compactBtnText}
        />
        <IconButton
          icon="import"
          size={36}
          iconSize={18}
          variant="secondary"
          onPress={onImportGeo}
          disabled={isWalkingRecording}
          accessibilityLabel="Importar archivo geográfico"
        />
      </View>

      {showExportPicker && hasPoints && (
        <View
          style={[
            styles.exportRow,
            { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
          ]}
        >
          <Text style={[TYPOGRAPHY.label, { color: colors.textMuted }]}>FORMATO DE SALIDA</Text>
          <View style={styles.exportChips}>
            {EXPORT_FORMATS.map((fmt) => (
              <Chip
                key={fmt.key}
                label={fmt.label}
                tone="primary"
                onPress={() => {
                  setShowExportPicker(false);
                  onExportFormat?.(fmt.key);
                }}
              />
            ))}
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 12,
    right: 12,
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    zIndex: 100,
    gap: SPACING.sm,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  segmented: { flex: 1 },
  display: {
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACING.md,
    gap: SPACING.xs,
  },
  displayHeader: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  mainValue: { fontSize: 32, lineHeight: 38, fontWeight: '800', letterSpacing: -0.5 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs, marginTop: SPACING.xs },
  thresholdRow: { marginTop: SPACING.sm, gap: SPACING.xs },
  thresholdChips: { flexDirection: 'row', gap: SPACING.xs },
  actionsRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  secondaryRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  flex: { flex: 1 },
  // Con cuatro controles en una fila, el padding por defecto recorta las etiquetas.
  compactBtn: { paddingHorizontal: SPACING.xs },
  compactBtnText: { fontSize: 12 },
  exportRow: {
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACING.sm,
    gap: SPACING.xs,
  },
  exportChips: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs },
});

export default MeasurePanel;
