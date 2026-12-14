import React, { useState, useEffect, useCallback } from 'react';
import { StyleSheet, View, Text, ScrollView, TextInput, Switch } from 'react-native';
import { useAppTheme } from '../../utils/theme';
import { checkUpdatesWithToast, openUpdateDownload } from '../../utils/versionChecker';
import {
  Badge,
  Button,
  ConfirmDialog,
  Icon,
  ListRow,
  ModalSheet,
  SectionHeader,
  SegmentedControl,
} from '../../design';
import { RADIUS, SPACING, TYPOGRAPHY } from '../../design/tokens';

/**
 * Ajustes. Antes era una tarjeta centrada con emojis; ahora es una hoja
 * inferior con secciones, control segmentado de tema y estados claros.
 */

const THEME_OPTIONS = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
  { value: 'contrast', label: 'Contraste' },
];

const SettingsModal = ({
  visible,
  onClose,
  savedDni,
  onSaveDni,
  onClearDni,
  showFavoritesOnMap,
  onToggleFavoritesOnMap,
  appVersion,
  onOpenGeofenceModal,
}) => {
  const { themeMode, setThemeMode, colors } = useAppTheme();
  const [dniDraft, setDniDraft] = useState(savedDni || '');
  const [confirmClear, setConfirmClear] = useState(false);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (visible) setDniDraft(savedDni || '');
  }, [visible, savedDni]);

  const saveDni = useCallback(() => {
    const clean = String(dniDraft || '')
      .trim()
      .toUpperCase();
    if (!clean) return;
    onSaveDni?.(clean);
  }, [dniDraft, onSaveDni]);

  const [updateAvailable, setUpdateAvailable] = useState(null);

  const checkUpdates = useCallback(async () => {
    setChecking(true);
    try {
      const result = await checkUpdatesWithToast(appVersion);
      if (result.status === 'update') setUpdateAvailable(result);
    } finally {
      setChecking(false);
    }
  }, [appVersion]);

  return (
    <>
      <ModalSheet
        visible={visible}
        onClose={onClose}
        title="Ajustes"
        subtitle={`GeoCatastro ${appVersion || ''}`}
        icon="settings"
        heightRatio={0.88}
        footer={<Button title="Cerrar" onPress={onClose} fullWidth />}
        testID="settings-modal"
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <SectionHeader title="APARIENCIA" style={styles.section} />
          <SegmentedControl
            options={THEME_OPTIONS}
            value={themeMode}
            onChange={setThemeMode}
            style={styles.segmented}
          />
          <Text style={[TYPOGRAPHY.caption, styles.hint, { color: colors.textMuted }]}>
            El tema afecta a la interfaz. El mapa mantiene siempre la cartografía oficial, que no
            tiene versión oscura.
          </Text>

          <SectionHeader title="MAPA" style={styles.section} />
          <View
            style={[styles.box, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
          >
            <View style={styles.row}>
              <Icon name="favorite" size={20} color={colors.warning} />
              <View style={styles.rowText}>
                <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.text }]}>
                  Mostrar favoritos en el mapa
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                  Coloca marcadores dorados en tus fincas guardadas
                </Text>
              </View>
              <Switch
                value={showFavoritesOnMap}
                onValueChange={onToggleFavoritesOnMap}
                trackColor={{ false: colors.borderStrong, true: colors.warningBorder }}
                thumbColor={showFavoritesOnMap ? colors.warning : colors.surface}
              />
            </View>
          </View>

          {!!onOpenGeofenceModal && (
            <>
              <SectionHeader title="ALERTAS" style={styles.section} />
              <ListRow
                icon="notification"
                title="Alertas de finca"
                subtitle="Aviso al llegar o salir de una parcela guardada (Android)"
                onPress={() => {
                  onClose();
                  onOpenGeofenceModal();
                }}
              />
            </>
          )}

          <SectionHeader title="PRIVACIDAD Y ACCESO" style={styles.section} />
          <View
            style={[styles.box, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
          >
            <View style={styles.row}>
              <Icon name="security" size={20} color={colors.success} />
              <View style={styles.rowText}>
                <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.text }]}>
                  NIF / DNI para la Sede de Bizkaia
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                  Se guarda cifrado en el dispositivo (Expo SecureStore) y solo se usa para
                  autorrellenar el formulario oficial.
                </Text>
              </View>
              {!!savedDni && <Badge label="Guardado" tone="success" icon="check" />}
            </View>

            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.inputBg,
                  borderColor: colors.borderStrong,
                  color: colors.text,
                },
              ]}
              placeholder="Ej: 12345678Z"
              placeholderTextColor={colors.textMuted}
              value={dniDraft}
              onChangeText={setDniDraft}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={9}
              accessibilityLabel="NIF o DNI"
            />

            <View style={styles.dniRow}>
              <Button
                title="Guardar"
                icon="save"
                onPress={saveDni}
                disabled={!dniDraft.trim() || dniDraft.trim().toUpperCase() === savedDni}
                style={styles.flex2}
              />
              {!!savedDni && (
                <Button
                  title="Borrar"
                  icon="delete"
                  variant="secondary"
                  onPress={() => setConfirmClear(true)}
                  style={styles.flex1}
                />
              )}
            </View>
          </View>

          <SectionHeader title="APLICACIÓN" style={styles.section} />
          <View
            style={[styles.box, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
          >
            <View style={styles.row}>
              <Icon name="update" size={20} color={colors.primary} />
              <View style={styles.rowText}>
                <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.text }]}>
                  GeoCatastro {appVersion}
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                  Comprueba si hay una versión nueva publicada en GitHub.
                </Text>
              </View>
            </View>
            <Button
              title="Buscar actualizaciones"
              icon="refresh"
              variant="secondary"
              loading={checking}
              onPress={checkUpdates}
              fullWidth
              style={styles.updateBtn}
            />
          </View>
        </ScrollView>
      </ModalSheet>

      <ConfirmDialog
        visible={!!updateAvailable}
        title="Nueva versión disponible"
        message={`Existe la versión ${updateAvailable?.latestTag || ''} de GeoCatastro. ¿Quieres descargarla ahora?`}
        confirmLabel="Descargar"
        icon="update"
        onCancel={() => setUpdateAvailable(null)}
        onConfirm={() => {
          const target = updateAvailable;
          setUpdateAvailable(null);
          openUpdateDownload(target);
        }}
      />

      <ConfirmDialog
        visible={confirmClear}
        title="Borrar NIF / DNI"
        message="¿Quieres eliminar el NIF/DNI guardado en este dispositivo? Tendrás que volver a teclearlo para abrir fichas de Bizkaia."
        confirmLabel="Borrar"
        icon="delete"
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          setConfirmClear(false);
          setDniDraft('');
          onClearDni?.();
        }}
      />
    </>
  );
};

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: SPACING.lg, paddingBottom: SPACING.xl },
  section: { paddingHorizontal: 0, marginTop: SPACING.md },
  segmented: { marginTop: SPACING.xs },
  hint: { marginTop: SPACING.sm },
  box: {
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACING.md,
    gap: SPACING.md,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  rowText: { flex: 1, gap: 2 },
  input: {
    height: 46,
    borderRadius: RADIUS.sm,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: SPACING.md,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 2,
    textAlign: 'center',
  },
  dniRow: { flexDirection: 'row', gap: SPACING.sm },
  flex1: { flex: 1 },
  flex2: { flex: 2 },
  updateBtn: { marginTop: SPACING.xs },
});

export default SettingsModal;
