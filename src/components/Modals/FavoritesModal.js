import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  Alert,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { getFavorites, removeFavorite } from '../../services/storage/favoritesStorage';
import { exportUnifiedBackup, restoreUnifiedBackup } from '../../services/storage/backupStorage';
import { formatDate } from '../../utils/formatters';
import { openGpsNavigation } from '../../utils/navigationLauncher';
import { useAppTheme } from '../../utils/theme';
import PhotoViewerModal from './PhotoViewerModal';

const FavoritesModal = ({
  visible,
  onClose,
  onSelectFavorite,
  onEditFavorite,
  onDataRestored,
}) => {
  const { colors } = useAppTheme();
  const [favorites, setFavorites] = useState([]);
  const [filterText, setFilterText] = useState('');
  const [previewPhotoUri, setPreviewPhotoUri] = useState(null);
  const [previewPhotoTitle, setPreviewPhotoTitle] = useState('');

  useEffect(() => {
    if (visible) {
      loadData();
    }
  }, [visible]);

  const loadData = async () => {
    try {
      const data = await getFavorites();
      setFavorites(data);
    } catch (e) {
      console.error('Error cargando favoritos:', e);
    }
  };

  const handleDelete = (item) => {
    Alert.alert(
      'Eliminar Favorito',
      `¿Deseas eliminar "${item.customName}" de tus favoritos?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              const updated = await removeFavorite(item.id);
              setFavorites(updated);
              onDataRestored?.();
            } catch (e) {
              Alert.alert('Error', 'No se pudo eliminar el favorito.');
            }
          },
        },
      ]
    );
  };

  const handleCopyRc = async (rc) => {
    await Clipboard.setStringAsync(String(rc || ''));
    Alert.alert('Copiado', `Referencia Catastral copiada:\n${rc}`);
  };

  const handleExportBackup = async () => {
    const res = await exportUnifiedBackup({ includePhotos: true });
    if (res.success && res.countFavorites !== undefined) {
      const skippedMsg =
        res.skippedPhotosCount > 0
          ? `\n• (${res.skippedPhotosCount} foto(s) >4 MB omitidas del paquete)`
          : '';
      Alert.alert(
        'Copia Exportada',
        `Se ha generado la copia de seguridad integral con:\n• ${res.countFavorites} Fincas Favoritas\n• ${res.countMeasurements} Mediciones Guardadas${skippedMsg}`
      );
    }
  };

  const handleRestoreBackup = async () => {
    Alert.alert(
      'Restaurar Copia Integral',
      'Se importarán las Fincas Favoritas, Fotos y Mediciones desde un archivo JSON sin borrar las existentes. ¿Deseas continuar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Seleccionar Archivo JSON',
          onPress: async () => {
            const res = await restoreUnifiedBackup();
            if (res.success) {
              await loadData();
              onDataRestored?.();
              Alert.alert(
                'Restauración Completada',
                `Se han restaurado con éxito:\n• ${res.restoredFavorites} Favoritos\n• ${res.restoredMeasurements} Mediciones\n• ${res.restoredPhotosCount || 0} Fotos restauradas\n\nTotal acumulado: ${res.totalFavoritesNow} fincas y ${res.totalMeasurementsNow} mediciones.`
              );
            }
          },
        },
      ]
    );
  };

  const filtered = favorites.filter((f) => {
    if (!filterText.trim()) return true;
    const term = filterText.toLowerCase();
    const nameMatch = (f.customName || '').toLowerCase().includes(term);
    const addrMatch = (f.address || '').toLowerCase().includes(term);
    const rcMatch = (f.refCat || f.ref20 || '').toLowerCase().includes(term);
    const notesMatch = (f.notes || '').toLowerCase().includes(term);
    return nameMatch || addrMatch || rcMatch || notesMatch;
  });

  return (
    <>
      <Modal visible={visible} transparent={true} animationType="slide" onRequestClose={onClose}>
        <View style={[styles.modalBackdrop, { backgroundColor: colors.backdrop }]}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
            <View style={styles.header}>
              <Text style={[styles.title, { color: colors.warning }]}>
                ⭐ Fincas y Parcelas Guardadas
              </Text>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Text style={[styles.closeBtnText, { color: colors.textMuted }]}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.backupToolbar}>
              <TouchableOpacity
                style={[
                  styles.btnBackupExport,
                  { backgroundColor: colors.primaryBg, borderColor: colors.primaryBorder },
                ]}
                onPress={handleExportBackup}
              >
                <Text style={[styles.btnBackupExportText, { color: colors.primary }]}>
                  📤 Copia Total (JSON)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.btnBackupRestore,
                  { backgroundColor: colors.successBg, borderColor: colors.successBorder },
                ]}
                onPress={handleRestoreBackup}
              >
                <Text style={[styles.btnBackupRestoreText, { color: colors.success }]}>
                  📥 Restaurar Copia
                </Text>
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
              placeholder="Filtrar por nombre, dirección o notas..."
              placeholderTextColor={colors.textMuted}
              value={filterText}
              onChangeText={setFilterText}
            />

            <ScrollView style={styles.listScroll}>
              {filtered.length === 0 ? (
                <View style={styles.emptyContainer}>
                  <Text style={styles.emptyIcon}>⭐</Text>
                  <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                    No tienes parcelas guardadas en favoritos.
                  </Text>
                  <Text style={[styles.emptySubText, { color: colors.textMuted }]}>
                    Toca cualquier parcela en el mapa y pulsa el botón ⭐ en su ficha para guardarla aquí con tus fotos y notas.
                  </Text>
                </View>
              ) : (
                filtered.map((item) => {
                  const targetRef = item.ref20 || item.refCat;
                  const itemPhotos = item.photos || [];

                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.itemCard,
                        { backgroundColor: colors.warningBg, borderColor: colors.warningBorder },
                      ]}
                    >
                      <View style={styles.itemHeader}>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.itemTitle, { color: colors.text }]}>
                            ⭐ {item.customName}
                          </Text>
                          <Text
                            style={[styles.itemAddress, { color: colors.textSecondary }]}
                            numberOfLines={2}
                          >
                            📍 {item.address}
                          </Text>
                          <Text style={[styles.itemRef, { color: colors.warning }]}>
                            Ref: {targetRef}
                          </Text>
                          {item.savedAt ? (
                            <Text style={[styles.itemDate, { color: colors.textMuted }]}>
                              Guardado: {formatDate(item.savedAt)}
                            </Text>
                          ) : null}
                        </View>
                      </View>

                      {item.notes ? (
                        <Text
                          style={[
                            styles.itemNotes,
                            {
                              color: colors.textSecondary,
                              backgroundColor: colors.surface,
                              borderColor: colors.warningBorder,
                            },
                          ]}
                          numberOfLines={3}
                        >
                          📝 {item.notes}
                        </Text>
                      ) : null}

                      {itemPhotos.length > 0 && (
                        <View style={styles.photoThumbList}>
                          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                            {itemPhotos.map((ph, idx) => (
                              <TouchableOpacity
                                key={idx}
                                style={[
                                  styles.miniPhotoThumb,
                                  { borderColor: colors.warningBorder },
                                ]}
                                onPress={() => {
                                  setPreviewPhotoUri(ph.uri);
                                  setPreviewPhotoTitle(item.customName);
                                }}
                              >
                                <Image source={{ uri: ph.uri }} style={styles.miniPhotoImage} />
                              </TouchableOpacity>
                            ))}
                          </ScrollView>
                        </View>
                      )}

                      <View style={styles.itemActionsRow}>
                        <TouchableOpacity
                          style={[styles.btnOpen, { backgroundColor: colors.warning }]}
                          onPress={() => {
                            onClose();
                            onSelectFavorite(item);
                          }}
                        >
                          <Text style={styles.btnOpenText}>🗺️ Mapa</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[
                            styles.btnNavigate,
                            { backgroundColor: colors.successBg, borderColor: colors.successBorder },
                          ]}
                          onPress={() =>
                            openGpsNavigation(
                              item.lat,
                              item.lon,
                              item.customName || item.address
                            )
                          }
                        >
                          <Text style={[styles.btnNavigateText, { color: colors.success }]}>
                            🚗 Ruta
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[
                            styles.btnCopy,
                            { backgroundColor: colors.surface, borderColor: colors.warningBorder },
                          ]}
                          onPress={() => handleCopyRc(targetRef)}
                        >
                          <Text style={[styles.btnCopyText, { color: colors.warning }]}>📋</Text>
                        </TouchableOpacity>

                        {onEditFavorite && (
                          <TouchableOpacity
                            style={[
                              styles.btnEdit,
                              { backgroundColor: colors.primaryBg, borderColor: colors.primaryBorder },
                            ]}
                            onPress={() => {
                              onClose();
                              onEditFavorite(item);
                            }}
                          >
                            <Text style={[styles.btnCopyText, { color: colors.primary }]}>✏️</Text>
                          </TouchableOpacity>
                        )}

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
                    </View>
                  );
                })
              )}
            </ScrollView>

            <TouchableOpacity
              style={[styles.btnCloseFooter, { backgroundColor: colors.surfaceAlt }]}
              onPress={onClose}
            >
              <Text style={[styles.btnCloseFooterText, { color: colors.textSecondary }]}>
                Cerrar
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <PhotoViewerModal
        visible={!!previewPhotoUri}
        photoUri={previewPhotoUri}
        photoTitle={previewPhotoTitle}
        onClose={() => setPreviewPhotoUri(null)}
      />
    </>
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
    marginBottom: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  closeBtn: {
    padding: 4,
  },
  closeBtnText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  backupToolbar: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  btnBackupExport: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
  },
  btnBackupExportText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  btnBackupRestore: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
  },
  btnBackupRestoreText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  searchInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    marginBottom: 10,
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
  itemAddress: {
    fontSize: 12,
    marginTop: 3,
  },
  itemRef: {
    fontSize: 11,
    fontFamily: 'monospace',
    marginTop: 2,
  },
  itemDate: {
    fontSize: 10,
    marginTop: 3,
  },
  itemNotes: {
    fontSize: 12,
    padding: 6,
    borderRadius: 6,
    marginTop: 6,
    fontStyle: 'italic',
    borderWidth: 1,
  },
  photoThumbList: {
    marginTop: 8,
    marginBottom: 4,
  },
  miniPhotoThumb: {
    marginRight: 6,
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 1,
  },
  miniPhotoImage: {
    width: 44,
    height: 44,
    borderRadius: 6,
  },
  itemActionsRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 10,
    alignItems: 'center',
  },
  btnOpen: {
    flex: 2,
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
  },
  btnOpenText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  btnNavigate: {
    flex: 1.4,
    borderWidth: 1,
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
  },
  btnNavigateText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  btnCopy: {
    paddingHorizontal: 9,
    borderWidth: 1,
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
  },
  btnEdit: {
    paddingHorizontal: 9,
    borderWidth: 1,
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
  },
  btnCopyText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  btnDelete: {
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 6,
    borderWidth: 1,
  },
  btnDeleteText: {
    fontSize: 12,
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

export default FavoritesModal;
