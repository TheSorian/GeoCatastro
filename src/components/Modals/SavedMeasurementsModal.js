import React, { useState, useEffect, useMemo } from 'react';
import { StyleSheet, View, Text, TextInput, ScrollView } from 'react-native';
import {
  getSavedMeasurements,
  removeMeasurement,
} from '../../services/storage/measurementsStorage';
import { exportMeasurementToFormat } from '../../services/export/geoExporter';
import { formatArea, formatDistance, formatDate } from '../../utils/formatters';
import { useAppTheme } from '../../utils/theme';
import {
  Badge,
  Button,
  Card,
  Chip,
  ConfirmDialog,
  EmptyState,
  Icon,
  IconButton,
  ModalSheet,
  useToast,
} from '../../design';
import { RADIUS, SPACING, TYPOGRAPHY } from '../../design/tokens';

/**
 * Historial de mediciones guardadas. Migrado a ModalSheet y al sistema
 * de diseño: confirmación propia de borrado, toast de resultado y
 * exportación en chips.
 */

const FORMATS = ['kml', 'geojson', 'gpx', 'gml'];

const SavedMeasurementsModal = ({ visible, onClose, onLoadMeasurement }) => {
  const { colors } = useAppTheme();
  const toast = useToast();
  const [measurements, setMeasurements] = useState([]);
  const [filterText, setFilterText] = useState('');
  const [exportOpenId, setExportOpenId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);

  useEffect(() => {
    if (visible) {
      setExportOpenId(null);
      loadData();
    }
  }, [visible]);

  const loadData = async () => {
    try {
      setMeasurements(await getSavedMeasurements());
    } catch (e) {
      toast.show('No se pudieron cargar las mediciones.', 'error');
    }
  };

  const confirmDelete = async () => {
    const item = pendingDelete;
    setPendingDelete(null);
    if (!item) return;
    try {
      const updated = await removeMeasurement(item.id);
      setMeasurements(updated);
      toast.show(`"${item.name}" eliminada.`, 'success');
    } catch (e) {
      toast.show('No se pudo eliminar la medición.', 'error');
    }
  };

  const filtered = useMemo(() => {
    const term = filterText.trim().toLowerCase();
    if (!term) return measurements;
    return measurements.filter((m) =>
      [m.name, m.notes, m.parcelName, m.parcelRef]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(term))
    );
  }, [measurements, filterText]);

  return (
    <>
      <ModalSheet
        visible={visible}
        onClose={onClose}
        title="Mediciones guardadas"
        subtitle={
          measurements.length ? `${measurements.length} medición(es)` : 'Aún no hay ninguna'
        }
        icon="history"
        heightRatio={0.88}
        testID="saved-measurements-modal"
      >
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.inputBg, borderColor: colors.borderStrong },
          ]}
        >
          <Icon name="search" size={18} color={colors.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Filtrar por nombre, notas o parcela"
            placeholderTextColor={colors.textMuted}
            value={filterText}
            onChangeText={setFilterText}
            accessibilityLabel="Filtrar mediciones"
          />
          {!!filterText && (
            <IconButton
              icon="close"
              size={30}
              iconSize={15}
              variant="plain"
              onPress={() => setFilterText('')}
              accessibilityLabel="Limpiar filtro"
            />
          )}
        </View>

        <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          {filtered.length === 0 ? (
            <EmptyState
              icon="measure"
              title={filterText ? 'Sin resultados' : 'No hay mediciones guardadas'}
              description={
                filterText
                  ? 'Prueba con otro nombre.'
                  : 'Usa la herramienta de medir en el mapa y pulsa «Guardar» para conservarlas aquí.'
              }
            />
          ) : (
            filtered.map((item) => {
              const isArea = item.mode === 'area';
              const stats = item.stats || {};
              const showFormats = exportOpenId === item.id;

              return (
                <Card key={item.id} style={styles.card}>
                  <View style={styles.cardHeader}>
                    <View style={styles.cardTitleWrap}>
                      <Text
                        style={[TYPOGRAPHY.subheading, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>
                      <Text style={[TYPOGRAPHY.label, { color: colors.textMuted }]}>
                        {formatDate(item.createdAt)}
                      </Text>
                    </View>
                    <Badge
                      icon={isArea ? 'area' : 'ruler'}
                      label={isArea ? 'Área' : 'Distancia'}
                      tone={isArea ? 'primary' : 'warning'}
                    />
                  </View>

                  <View style={styles.chipsRow}>
                    {isArea ? (
                      <>
                        <Chip icon="area" label={formatArea(stats.area)} size="sm" />
                        <Chip icon="perimeter" label={formatDistance(stats.perimeter)} size="sm" />
                      </>
                    ) : (
                      <Chip icon="ruler" label={formatDistance(stats.distance)} size="sm" />
                    )}
                    <Chip
                      icon="pin"
                      label={`${item.points?.length || stats.pointsCount || 0} puntos`}
                      size="sm"
                    />
                    {!!item.parcelRef && (
                      <Chip
                        icon="parcel"
                        tone="primary"
                        label={item.parcelName || item.parcelRef}
                        size="sm"
                      />
                    )}
                  </View>

                  {!!item.notes && (
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                      {item.notes}
                    </Text>
                  )}

                  <View style={styles.actionsRow}>
                    <Button
                      title="Cargar"
                      icon="map"
                      size="sm"
                      onPress={() => {
                        onClose();
                        onLoadMeasurement(item);
                      }}
                      style={styles.flex}
                    />
                    <Button
                      title="Exportar"
                      icon="export"
                      size="sm"
                      variant="secondary"
                      onPress={() => setExportOpenId(showFormats ? null : item.id)}
                      style={styles.flex}
                    />
                    <IconButton
                      icon="delete"
                      size={36}
                      iconSize={18}
                      variant="plain"
                      color={colors.danger}
                      onPress={() => setPendingDelete(item)}
                      accessibilityLabel={`Eliminar ${item.name}`}
                    />
                  </View>

                  {showFormats && (
                    <View
                      style={[
                        styles.exportRow,
                        { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
                      ]}
                    >
                      {FORMATS.map((fmt) => (
                        <Chip
                          key={fmt}
                          label={fmt.toUpperCase()}
                          tone="primary"
                          onPress={() => {
                            setExportOpenId(null);
                            exportMeasurementToFormat(item, fmt);
                          }}
                        />
                      ))}
                    </View>
                  )}
                </Card>
              );
            })
          )}
        </ScrollView>
      </ModalSheet>

      <ConfirmDialog
        visible={!!pendingDelete}
        title="Eliminar medición"
        message={`¿Quieres eliminar "${pendingDelete?.name || ''}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        icon="delete"
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </>
  );
};

const styles = StyleSheet.create({
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginHorizontal: SPACING.lg,
    paddingHorizontal: SPACING.md,
    height: 44,
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 0 },
  list: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: SPACING.xxl },
  card: { gap: SPACING.sm },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  cardTitleWrap: { flex: 1, gap: 2 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  flex: { flex: 1 },
  exportRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
    padding: SPACING.sm,
    borderRadius: RADIUS.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
});

export default SavedMeasurementsModal;
