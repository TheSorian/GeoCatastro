import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { getSavedMeasurements, removeMeasurement } from '../../services/storage/measurementsStorage';
import { exportMeasurementToFormat } from '../../services/export/geoExporter';
import { formatArea, formatDistance, formatDate } from '../../utils/formatters';
import { useAppTheme } from '../../utils/theme';

const SavedMeasurementsModal = ({ visible, onClose, onLoadMeasurement }) => {
  const { colors } = useAppTheme();
  const [measurements, setMeasurements] = useState([]);
  const [filterText, setFilterText] = useState('');
  const [exportOpenId, setExportOpenId] = useState(null);

  useEffect(() => {
    if (visible) {
      setExportOpenId(null);
      loadData();
    }
  }, [visible]);

  const loadData = async () => {
    try {
      const data = await getSavedMeasurements();
      setMeasurements(data);
    } catch (e) {
      console.error('Error cargando mediciones:', e);
    }
  };

  const handleDelete = (item) => {
    Alert.alert('Eliminar Medición', `¿Deseas eliminar la medición "${item.name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            const updated = await removeMeasurement(item.id);
            setMeasurements(updated);
          } catch (e) {
            Alert.alert('Error', 'No se pudo eliminar la medición.');
          }
        },
      },
    ]);
  };

  const filtered = measurements.filter((m) => {
    if (!filterText.trim()) return true;
    const term = filterText.toLowerCase();
    const nameMatch = (m.name || '').toLowerCase().includes(term);
    const notesMatch = (m.notes || '').toLowerCase().includes(term);
    return nameMatch || notesMatch;
  });

  return (
    <Modal visible={visible} transparent={true} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.modalBackdrop, { backgroundColor: colors.backdrop }]}>
        <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.primary }]}>
              📂 Mis Mediciones Guardadas
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={[styles.closeBtnText, { color: colors.textMuted }]}>✕</Text>
            </TouchableOpacity>
          </View>

          <TextInput
            style={[
              styles.searchInput,
              {
                borderColor: colors.borderStrong,
                backgroundColor: colors.inputBg,
                color: colors.text,
              },
            ]}
            placeholder="Filtrar por nombre o notas..."
            placeholderTextColor={colors.textMuted}
            value={filterText}
            onChangeText={setFilterText}
          />

          <ScrollView style={styles.listScroll}>
            {filtered.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyIcon}>📐</Text>
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                  No tienes mediciones guardadas aún.
                </Text>
                <Text style={[styles.emptySubText, { color: colors.textMuted }]}>
                  Usa la herramienta de medir en el mapa y pulsa "Guardar" para conservarlas aquí.
                </Text>
              </View>
            ) : (
              filtered.map((item) => {
                const isArea = item.mode === 'area';
                const stats = item.stats || {};
                const showFormats = exportOpenId === item.id;

                return (
                  <View
                    key={item.id}
                    style={[
                      styles.itemCard,
                      { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
                    ]}
                  >
                    <View style={styles.itemHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.itemTitle, { color: colors.text }]}>{item.name}</Text>
                        <Text style={[styles.itemDate, { color: colors.textMuted }]}>
                          🕒 {formatDate(item.createdAt)}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.typeBadge,
                          { backgroundColor: isArea ? colors.primaryBg : colors.dangerBg },
                        ]}
                      >
                        <Text
                          style={[
                            styles.typeBadgeText,
                            { color: isArea ? colors.primary : colors.danger },
                          ]}
                        >
                          {isArea ? '📐 Área' : '📏 Distancia'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.statsRow}>
                      {isArea ? (
                        <>
                          <Text
                            style={[
                              styles.statChip,
                              {
                                color: colors.textSecondary,
                                backgroundColor: colors.surface,
                                borderColor: colors.border,
                              },
                            ]}
                          >
                            Área: <Text style={styles.bold}>{formatArea(stats.area)}</Text>
                          </Text>
                          <Text
                            style={[
                              styles.statChip,
                              {
                                color: colors.textSecondary,
                                backgroundColor: colors.surface,
                                borderColor: colors.border,
                              },
                            ]}
                          >
                            Perím.: <Text style={styles.bold}>{formatDistance(stats.perimeter)}</Text>
                          </Text>
                        </>
                      ) : (
                        <Text
                          style={[
                            styles.statChip,
                            {
                              color: colors.textSecondary,
                              backgroundColor: colors.surface,
                              borderColor: colors.border,
                            },
                          ]}
                        >
                          Distancia: <Text style={styles.bold}>{formatDistance(stats.distance)}</Text>
                        </Text>
                      )}
                      <Text
                        style={[
                          styles.statChip,
                          {
                            color: colors.textSecondary,
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        Puntos:{' '}
                        <Text style={styles.bold}>
                          {item.points?.length || stats.pointsCount || 0}
                        </Text>
                      </Text>
                    </View>

                    {item.notes ? (
                      <Text
                        style={[
                          styles.itemNotes,
                          { color: colors.textSecondary, backgroundColor: colors.surface },
                        ]}
                        numberOfLines={2}
                      >
                        📝 {item.notes}
                      </Text>
                    ) : null}

                    <View style={styles.itemActionsRow}>
                      <TouchableOpacity
                        style={[styles.btnLoad, { backgroundColor: colors.primary }]}
                        onPress={() => {
                          onClose();
                          onLoadMeasurement(item);
                        }}
                      >
                        <Text style={[styles.btnLoadText, { color: colors.primaryText }]}>
                          🗺️ Cargar en Mapa
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.btnExport,
                          { backgroundColor: colors.primaryBg, borderColor: colors.primaryBorder },
                        ]}
                        onPress={() => setExportOpenId(showFormats ? null : item.id)}
                      >
                        <Text style={[styles.btnExportText, { color: colors.primary }]}>
                          📤 Exportar
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.btnDelete,
                          { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
                        ]}
                        onPress={() => handleDelete(item)}
                      >
                        <Text style={[styles.btnDeleteText, { color: colors.danger }]}>🗑</Text>
                      </TouchableOpacity>
                    </View>

                    {showFormats && (
                      <View style={styles.formatRow}>
                        {['kml', 'geojson', 'gpx', 'gml'].map((fmt) => (
                          <TouchableOpacity
                            key={fmt}
                            style={[
                              styles.formatPill,
                              { backgroundColor: colors.surface, borderColor: colors.primaryBorder },
                            ]}
                            onPress={() => {
                              setExportOpenId(null);
                              exportMeasurementToFormat(item, fmt);
                            }}
                          >
                            <Text style={[styles.formatPillText, { color: colors.primary }]}>
                              {fmt.toUpperCase()}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </ScrollView>

          <TouchableOpacity
            style={[styles.btnCloseFooter, { backgroundColor: colors.surfaceAlt }]}
            onPress={onClose}
          >
            <Text style={[styles.btnCloseFooterText, { color: colors.textSecondary }]}>Cerrar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    borderRadius: 16,
    width: '100%',
    maxWidth: 440,
    maxHeight: '85%',
    padding: 18,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 17,
    fontWeight: 'bold',
  },
  closeBtn: {
    padding: 4,
  },
  closeBtnText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  searchInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    marginBottom: 12,
  },
  listScroll: {
    maxHeight: 400,
  },
  emptyContainer: {
    padding: 30,
    alignItems: 'center',
  },
  emptyIcon: {
    fontSize: 36,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  emptySubText: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 16,
  },
  itemCard: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  itemDate: {
    fontSize: 11,
    marginTop: 2,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  statChip: {
    fontSize: 11,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
  },
  bold: {
    fontWeight: 'bold',
  },
  itemNotes: {
    fontSize: 12,
    padding: 6,
    borderRadius: 6,
    marginTop: 6,
    fontStyle: 'italic',
  },
  itemActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    alignItems: 'center',
  },
  btnLoad: {
    flex: 2,
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
  },
  btnLoadText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  btnExport: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
  },
  btnExportText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  btnDelete: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 6,
    borderWidth: 1,
  },
  btnDeleteText: {
    fontSize: 12,
  },
  formatRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
  },
  formatPill: {
    flex: 1,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
  },
  formatPillText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  btnCloseFooter: {
    marginTop: 12,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  btnCloseFooterText: {
    fontWeight: 'bold',
    fontSize: 13,
  },
});

export default SavedMeasurementsModal;
