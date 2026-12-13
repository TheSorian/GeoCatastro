import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  ScrollView,
  Image,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { persistPhotoAsync } from '../../services/storage/photoStorage';
import { useAppTheme } from '../../utils/theme';
import { Badge, Button, Icon, IconButton, ModalSheet, SectionHeader, useToast } from '../../design';
import { RADIUS, SPACING, TYPOGRAPHY } from '../../design/tokens';
import PhotoViewerModal from './PhotoViewerModal';

/**
 * Guardar / editar favorito. Antes era un Alert con 4 botones para
 * elegir origen de la foto; ahora es una hoja con acciones visibles.
 */
const SaveFavoriteModal = ({ visible, onClose, parcel, onSave }) => {
  const { colors } = useAppTheme();
  const toast = useToast();
  const [customName, setCustomName] = useState('');
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState([]);
  const [previewPhotoUri, setPreviewPhotoUri] = useState(null);
  const [copyingPhotos, setCopyingPhotos] = useState(false);
  const [showPhotoSource, setShowPhotoSource] = useState(false);

  useEffect(() => {
    if (visible && parcel) {
      setCustomName(parcel.customName || parcel.address || 'Mi parcela');
      setNotes(parcel.notes || '');
      setPhotos(parcel.photos || []);
      setShowPhotoSource(false);
    }
  }, [visible, parcel]);

  const appendPersistedPhotos = async (rawList) => {
    setCopyingPhotos(true);
    try {
      const persisted = [];
      for (const item of rawList) {
        const persistentUri = await persistPhotoAsync(item.uri, item.name);
        persisted.push({ ...item, uri: persistentUri });
      }
      setPhotos((prev) => [...prev, ...persisted]);
    } finally {
      setCopyingPhotos(false);
    }
  };

  const pickFromDocumentPicker = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['image/jpeg', 'image/png', 'image/webp', 'image/*'],
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets?.length) {
        const file = result.assets[0];
        await appendPersistedPhotos([
          { uri: file.uri, name: file.name || 'foto.jpg', size: file.size, timestamp: Date.now() },
        ]);
      }
    } catch (err) {
      toast.show('No se pudo seleccionar la imagen.', 'error');
    }
  };

  const takePhoto = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        toast.show('Hace falta permiso de cámara para tomar fotos.', 'warning');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
      });
      if (!result.canceled && result.assets?.length) {
        const asset = result.assets[0];
        await appendPersistedPhotos([
          {
            uri: asset.uri,
            name: asset.fileName || 'foto_camara.jpg',
            size: asset.fileSize,
            timestamp: Date.now(),
          },
        ]);
      }
    } catch (e) {
      pickFromDocumentPicker();
    }
  };

  const pickFromGallery = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) return pickFromDocumentPicker();
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
        allowsMultipleSelection: true,
      });
      if (!result.canceled && result.assets?.length) {
        const items = result.assets.map((asset) => ({
          uri: asset.uri,
          name: asset.fileName || 'foto.jpg',
          size: asset.fileSize,
          timestamp: Date.now(),
        }));
        await appendPersistedPhotos(items);
      }
    } catch (e) {
      pickFromDocumentPicker();
    }
  };

  const handleSave = () => {
    if (!customName.trim()) {
      toast.show('Ponle un nombre para poder identificarla.', 'warning', {
        title: 'Falta el nombre',
      });
      return;
    }
    onSave(parcel, customName.trim(), notes.trim(), photos);
    onClose();
  };

  const photoSources = [
    { key: 'camera', icon: 'photo', label: 'Hacer una foto', onPress: takePhoto },
    { key: 'gallery', icon: 'gallery', label: 'Elegir de la galería', onPress: pickFromGallery },
    { key: 'files', icon: 'document', label: 'Desde un archivo', onPress: pickFromDocumentPicker },
  ];

  return (
    <>
      <ModalSheet
        visible={visible}
        onClose={onClose}
        title="Guardar en favoritos"
        subtitle="Notas y fotos privadas, solo en tu dispositivo"
        icon="favorite"
        heightRatio={0.88}
        footer={
          <View style={styles.footer}>
            <Button title="Cancelar" variant="secondary" onPress={onClose} style={styles.flex} />
            <Button title="Guardar" icon="save" onPress={handleSave} style={styles.flex2} />
          </View>
        }
        testID="save-favorite-modal"
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View
            style={[
              styles.parcelBox,
              { backgroundColor: colors.warningBg, borderColor: colors.warningBorder },
            ]}
          >
            <Icon name="pin" size={18} color={colors.warning} />
            <View style={styles.flex}>
              <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.text }]} numberOfLines={2}>
                {parcel?.address || 'Ubicación'}
              </Text>
              <Text style={[TYPOGRAPHY.mono, { color: colors.warning }]}>
                {parcel?.ref20 || parcel?.refCat || '-'}
              </Text>
            </View>
          </View>

          <Text style={[TYPOGRAPHY.label, styles.label, { color: colors.textMuted }]}>NOMBRE</Text>
          <TextInput
            style={[
              styles.input,
              {
                borderColor: colors.borderStrong,
                backgroundColor: colors.inputBg,
                color: colors.text,
              },
            ]}
            placeholder="Casa del pueblo, parcela del olivar…"
            placeholderTextColor={colors.textMuted}
            value={customName}
            onChangeText={setCustomName}
            accessibilityLabel="Nombre del favorito"
          />

          <Text style={[TYPOGRAPHY.label, styles.label, { color: colors.textMuted }]}>
            NOTAS PRIVADAS
          </Text>
          <TextInput
            style={[
              styles.input,
              styles.textArea,
              {
                borderColor: colors.borderStrong,
                backgroundColor: colors.inputBg,
                color: colors.text,
              },
            ]}
            placeholder="Mojones, lindes, contacto, estado del cultivo…"
            placeholderTextColor={colors.textMuted}
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
            accessibilityLabel="Notas del favorito"
          />

          <SectionHeader
            title={`FOTOS (${photos.length})`}
            style={styles.sectionNoPad}
            right={
              <Button
                title="Añadir"
                icon="add"
                size="sm"
                variant="secondary"
                onPress={() => setShowPhotoSource((v) => !v)}
                disabled={copyingPhotos}
              />
            }
          />

          {copyingPhotos && (
            <View style={styles.copyingRow}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                Guardando fotos en el dispositivo…
              </Text>
            </View>
          )}

          {showPhotoSource && (
            <View
              style={[
                styles.sourceBox,
                { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
              ]}
            >
              {photoSources.map((src) => (
                <Pressable
                  key={src.key}
                  onPress={() => {
                    setShowPhotoSource(false);
                    src.onPress();
                  }}
                  style={({ pressed }) => [styles.sourceRow, { opacity: pressed ? 0.7 : 1 }]}
                  accessibilityRole="button"
                >
                  <Icon name={src.icon} size={20} color={colors.primary} />
                  <Text style={[TYPOGRAPHY.body, { color: colors.text }]}>{src.label}</Text>
                  <Icon name="chevronRight" size={16} color={colors.textMuted} />
                </Pressable>
              ))}
            </View>
          )}

          {photos.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.photoRow}
            >
              {photos.map((item, idx) => (
                <View key={`${item.uri}_${idx}`} style={styles.thumbWrap}>
                  <Pressable
                    onPress={() => setPreviewPhotoUri(item.uri)}
                    accessibilityLabel="Ver foto"
                  >
                    <Image
                      source={{ uri: item.uri }}
                      style={[styles.thumb, { borderColor: colors.border }]}
                    />
                  </Pressable>
                  <View style={styles.thumbRemove}>
                    <IconButton
                      icon="close"
                      size={26}
                      iconSize={13}
                      variant="surface"
                      onPress={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                      accessibilityLabel="Quitar foto"
                    />
                  </View>
                </View>
              ))}
            </ScrollView>
          ) : (
            <View style={styles.noPhotos}>
              <Badge icon="gallery" label="Sin fotos todavía" />
            </View>
          )}
        </ScrollView>
      </ModalSheet>

      <PhotoViewerModal
        visible={!!previewPhotoUri}
        photoUri={previewPhotoUri}
        photoTitle={customName || 'Foto de la finca'}
        onClose={() => setPreviewPhotoUri(null)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: SPACING.lg, paddingBottom: SPACING.xl, gap: SPACING.xs },
  parcelBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
  },
  label: { marginTop: SPACING.sm },
  input: {
    minHeight: 46,
    borderRadius: RADIUS.sm,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    fontSize: 15,
  },
  textArea: { minHeight: 88, textAlignVertical: 'top' },
  sectionNoPad: { paddingHorizontal: 0, marginTop: SPACING.md },
  copyingRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  sourceBox: {
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: SPACING.xs,
    marginTop: SPACING.sm,
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.md,
    minHeight: 44,
  },
  photoRow: { gap: SPACING.sm, paddingVertical: SPACING.sm },
  thumbWrap: { position: 'relative' },
  thumb: { width: 84, height: 84, borderRadius: RADIUS.sm, borderWidth: StyleSheet.hairlineWidth },
  thumbRemove: { position: 'absolute', top: -6, right: -6 },
  noPhotos: { paddingVertical: SPACING.sm },
  footer: { flexDirection: 'row', gap: SPACING.sm, paddingBottom: SPACING.md },
  flex: { flex: 1 },
  flex2: { flex: 1.4 },
});

export default SaveFavoriteModal;
