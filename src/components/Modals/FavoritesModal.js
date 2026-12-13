import React, { useState, useEffect, useMemo } from 'react';
import { StyleSheet, View, Text, TextInput, ScrollView, Image, Pressable } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { getFavorites, removeFavorite } from '../../services/storage/favoritesStorage';
import { exportUnifiedBackup, restoreUnifiedBackup } from '../../services/storage/backupStorage';
import { formatDate } from '../../utils/formatters';
import { openGpsNavigation } from '../../utils/navigationLauncher';
import { useAppTheme } from '../../utils/theme';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Icon,
  IconButton,
  ModalSheet,
  useToast,
} from '../../design';
import { RADIUS, SPACING, TYPOGRAPHY } from '../../design/tokens';
import PhotoViewerModal from './PhotoViewerModal';

/**
 * Favoritos. Migrado a ModalSheet y al sistema de diseño:
 * confirmaciones propias, toasts en lugar de Alert informativo y
 * tarjetas legibles con acciones de 44 px.
 */
const FavoritesModal = ({
  visible,
  onClose,
  onSelectFavorite,
  onEditFavorite,
  onDataRestored,
  compareMode,
}) => {
  const { colors } = useAppTheme();
  const toast = useToast();
  const [favorites, setFavorites] = useState([]);
  const [filterText, setFilterText] = useState('');
  const [previewPhotoUri, setPreviewPhotoUri] = useState(null);
  const [previewPhotoTitle, setPreviewPhotoTitle] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [pendingRestore, setPendingRestore] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (visible) loadData();
  }, [visible]);

  const loadData = async () => {
    try {
      setFavorites(await getFavorites());
    } catch (e) {
      toast.show('No se pudieron cargar los favoritos.', 'error');
    }
  };

  const confirmDelete = async () => {
    const item = pendingDelete;
    setPendingDelete(null);
    if (!item) return;
    try {
      const updated = await removeFavorite(item.id);
      setFavorites(updated);
      onDataRestored?.();
      toast.show(`"${item.customName}" eliminado.`, 'success');
    } catch (e) {
      toast.show('No se pudo eliminar el favorito.', 'error');
    }
  };

  const copyRc = async (rc) => {
    await Clipboard.setStringAsync(String(rc || ''));
    toast.show(String(rc), 'success', { title: 'Referencia copiada' });
  };

  const exportBackup = async () => {
    setBusy(true);
    try {
      const res = await exportUnifiedBackup({ includePhotos: true });
      if (res.success) {
        const skipped =
          res.skippedPhotosCount > 0 ? ` (${res.skippedPhotosCount} foto(s) omitidas)` : '';
        toast.show(
          `${res.countFavorites} fincas y ${res.countMeasurements} mediciones${skipped}`,
          'success',
          { title: 'Copia exportada' }
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const restoreBackup = async () => {
    setPendingRestore(false);
    setBusy(true);
    try {
      const res = await restoreUnifiedBackup();
      if (res.success) {
        await loadData();
        onDataRestored?.();
        toast.show(
          `${res.restoredFavorites} favoritos y ${res.restoredMeasurements} mediciones`,
          'success',
          { title: 'Copia restaurada' }
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const filtered = useMemo(() => {
    const term = filterText.trim().toLowerCase();
    if (!term) return favorites;
    return favorites.filter((f) =>
      [f.customName, f.address, f.refCat, f.ref20, f.notes]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(term))
    );
  }, [favorites, filterText]);

  return (
    <>
      <ModalSheet
        visible={visible}
        onClose={onClose}
        title="Fincas guardadas"
        subtitle={
          favorites.length === 0
            ? 'Aún no has guardado ninguna'
            : `${favorites.length} finca(s) · notas y fotos privadas`
        }
        icon="favorite"
        heightRatio={0.9}
        testID="favorites-modal"
      >
        <View style={styles.toolbar}>
          <Button
            title="Copia JSON"
            icon="backup"
            variant="secondary"
            size="sm"
            loading={busy}
            onPress={exportBackup}
            style={styles.flex}
          />
          <Button
            title="Restaurar"
            icon="restore"
            variant="secondary"
            size="sm"
            disabled={busy}
            onPress={() => setPendingRestore(true)}
            style={styles.flex}
          />
        </View>

        {compareMode?.enabled && (
          <View
            style={[
              styles.compareBar,
              { backgroundColor: colors.primaryBg, borderColor: colors.primaryBorder },
            ]}
          >
            <Icon name="compare" size={18} color={colors.primary} />
            <Text style={[TYPOGRAPHY.caption, styles.compareText, { color: colors.primary }]}>
              {compareMode.selectedIds?.length
                ? `${compareMode.selectedIds.length} de 2 seleccionadas`
                : 'Selecciona dos fincas para comparar'}
            </Text>
            <Button
              title="Comparar"
              size="sm"
              disabled={(compareMode.selectedIds?.length || 0) < 2}
              onPress={compareMode.onOpenCompare}
            />
          </View>
        )}

        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.inputBg, borderColor: colors.borderStrong },
          ]}
        >
          <Icon name="search" size={18} color={colors.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Filtrar por nombre, dirección o notas"
            placeholderTextColor={colors.textMuted}
            value={filterText}
            onChangeText={setFilterText}
            returnKeyType="search"
            accessibilityLabel="Filtrar favoritos"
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
              icon="favoriteOutline"
              title={filterText ? 'Sin resultados' : 'Todavía no hay favoritos'}
              description={
                filterText
                  ? 'Prueba con otro nombre, dirección o referencia.'
                  : 'Abre una parcela en el mapa y usa el botón de favorito de su ficha para guardarla con fotos y notas.'
              }
            />
          ) : (
            filtered.map((item) => {
              const targetRef = item.ref20 || item.refCat;
              const photos = item.photos || [];

              return (
                <Card key={item.id} style={styles.card} padded={false}>
                  <View style={styles.cardBody}>
                    <View style={styles.cardTitleRow}>
                      <Icon name="favorite" size={18} color={colors.warning} />
                      <Text
                        style={[TYPOGRAPHY.subheading, styles.cardTitle, { color: colors.text }]}
                      >
                        {item.customName}
                      </Text>
                      {compareMode?.enabled && (
                        <IconButton
                          icon="compare"
                          size={36}
                          iconSize={18}
                          variant="plain"
                          active={compareMode.selectedIds?.includes(item.id)}
                          onPress={() => compareMode.onToggle(item)}
                          accessibilityLabel={`Comparar ${item.customName}`}
                        />
                      )}
                      <IconButton
                        icon="delete"
                        size={36}
                        iconSize={18}
                        variant="plain"
                        color={colors.danger}
                        onPress={() => setPendingDelete(item)}
                        accessibilityLabel={`Eliminar ${item.customName}`}
                      />
                    </View>

                    <View style={styles.metaRow}>
                      <Badge icon="pin" label={item.address || 'Sin dirección'} />
                      {!!item.superficie && (
                        <Badge icon="area" label={item.superficie} tone="success" />
                      )}
                      {!!item.isRustic && <Badge icon="parcelRustic" label="Rústica" />}
                    </View>

                    <Pressable
                      onPress={() => copyRc(targetRef)}
                      accessibilityRole="button"
                      accessibilityLabel={`Copiar referencia ${targetRef}`}
                      style={styles.refRow}
                    >
                      <Text style={[TYPOGRAPHY.mono, { color: colors.warning }]}>{targetRef}</Text>
                      <Icon name="copy" size={14} color={colors.textMuted} />
                    </Pressable>

                    {!!item.notes && (
                      <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                        {item.notes}
                      </Text>
                    )}

                    {photos.length > 0 && (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.photoRow}
                      >
                        {photos.map((ph, idx) => (
                          <Pressable
                            key={`${ph.uri}_${idx}`}
                            onPress={() => {
                              setPreviewPhotoUri(ph.uri);
                              setPreviewPhotoTitle(item.customName);
                            }}
                            accessibilityLabel="Ver foto"
                          >
                            <Image
                              source={{ uri: ph.uri }}
                              style={[styles.thumb, { borderColor: colors.border }]}
                            />
                          </Pressable>
                        ))}
                      </ScrollView>
                    )}

                    <Text style={[TYPOGRAPHY.label, { color: colors.textMuted }]}>
                      Guardado el {formatDate(item.savedAt)}
                    </Text>
                  </View>

                  <View style={[styles.cardActions, { borderTopColor: colors.border }]}>
                    <Button
                      title="Mapa"
                      icon="map"
                      size="sm"
                      onPress={() => {
                        onClose();
                        onSelectFavorite(item);
                      }}
                      style={styles.flex}
                    />
                    <Button
                      title="Ruta"
                      icon="pin"
                      size="sm"
                      variant="secondary"
                      onPress={() =>
                        openGpsNavigation(item.lat, item.lon, item.customName || item.address)
                      }
                      style={styles.flex}
                    />
                    {!!onEditFavorite && (
                      <Button
                        title="Editar"
                        icon="edit"
                        size="sm"
                        variant="secondary"
                        onPress={() => {
                          onClose();
                          onEditFavorite(item);
                        }}
                        style={styles.flex}
                      />
                    )}
                  </View>
                </Card>
              );
            })
          )}
        </ScrollView>
      </ModalSheet>

      <ConfirmDialog
        visible={!!pendingDelete}
        title="Eliminar favorito"
        message={`¿Quieres eliminar "${pendingDelete?.customName || ''}"? También se borrarán sus fotos guardadas.`}
        confirmLabel="Eliminar"
        icon="delete"
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />

      <ConfirmDialog
        visible={pendingRestore}
        title="Restaurar copia"
        message="Se importarán fincas, fotos y mediciones desde un archivo JSON. No se borrará nada de lo que ya tienes."
        confirmLabel="Elegir archivo"
        icon="restore"
        destructive={false}
        onCancel={() => setPendingRestore(false)}
        onConfirm={restoreBackup}
      />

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
  toolbar: { flexDirection: 'row', gap: SPACING.sm, paddingHorizontal: SPACING.lg },
  compareBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginHorizontal: SPACING.lg,
    marginTop: SPACING.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  compareText: { flex: 1 },
  flex: { flex: 1 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginHorizontal: SPACING.lg,
    marginTop: SPACING.md,
    paddingHorizontal: SPACING.md,
    height: 44,
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 0 },
  list: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: SPACING.xxl },
  card: { overflow: 'hidden' },
  cardBody: { padding: SPACING.lg, gap: SPACING.sm },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  cardTitle: { flex: 1 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs },
  refRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  photoRow: { gap: SPACING.sm },
  thumb: { width: 64, height: 64, borderRadius: RADIUS.sm, borderWidth: StyleSheet.hairlineWidth },
  cardActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
    padding: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});

export default FavoritesModal;
