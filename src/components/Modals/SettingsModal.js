import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Switch,
  Alert,
} from 'react-native';
import { useAppTheme } from '../../utils/theme';
import { checkAppUpdate } from '../../utils/versionChecker';

const THEME_OPTIONS = [
  { key: 'system', label: '📱 Sistema' },
  { key: 'light', label: '☀️ Claro' },
  { key: 'dark', label: '🌙 Oscuro' },
  { key: 'contrast', label: '🔆 Alto Contraste' },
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
}) => {
  const { themeMode, setThemeMode, colors } = useAppTheme();
  const [dniDraft, setDniDraft] = useState(savedDni || '');

  useEffect(() => {
    if (visible) {
      setDniDraft(savedDni || '');
    }
  }, [visible, savedDni]);

  const handleSaveDniClick = () => {
    const clean = String(dniDraft || '').trim().toUpperCase();
    if (!clean) {
      Alert.alert('Campo vacío', 'Introduce un NIF/DNI o pulsa Borrar.');
      return;
    }
    onSaveDni(clean);
    Alert.alert('DNI Guardado', 'El NIF/DNI se ha guardado de forma cifrada en el dispositivo.');
  };

  const handleClearDniClick = () => {
    Alert.alert('Borrar NIF/DNI', '¿Deseas eliminar el NIF/DNI guardado de este dispositivo?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: () => {
          setDniDraft('');
          onClearDni();
        },
      },
    ]);
  };

  return (
    <Modal visible={visible} transparent={true} animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: colors.backdrop }]}>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>⚙️ Ajustes</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={[styles.closeBtnText, { color: colors.textMuted }]}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: 460 }} keyboardShouldPersistTaps="handled">
            {/* Tema */}
            <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>APARIENCIA</Text>
            <View style={styles.themeGrid}>
              {THEME_OPTIONS.map((opt) => {
                const active = themeMode === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[
                      styles.themePill,
                      { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
                      active && { borderColor: colors.primary, backgroundColor: colors.primaryBg },
                    ]}
                    onPress={() => setThemeMode(opt.key)}
                  >
                    <Text
                      style={[
                        styles.themePillText,
                        { color: colors.textSecondary },
                        active && { color: colors.primary, fontWeight: 'bold' },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Pines de favoritos */}
            <Text style={[styles.sectionLabel, { color: colors.textMuted, marginTop: 16 }]}>
              MAPA
            </Text>
            <View
              style={[
                styles.box,
                { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
              ]}
            >
              <View style={styles.rowBetween}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={[styles.boxTitle, { color: colors.text }]}>
                    ⭐ Mostrar favoritos en el mapa
                  </Text>
                  <Text style={[styles.boxSub, { color: colors.textMuted }]}>
                    Coloca marcadores dorados en tus fincas guardadas
                  </Text>
                </View>
                <Switch
                  value={showFavoritesOnMap}
                  onValueChange={onToggleFavoritesOnMap}
                  trackColor={{ false: colors.borderStrong, true: colors.warningBorder }}
                  thumbColor={showFavoritesOnMap ? colors.warning : '#f4f4f4'}
                />
              </View>
            </View>

            {/* DNI Bizkaia en SecureStore */}
            <Text style={[styles.sectionLabel, { color: colors.textMuted, marginTop: 16 }]}>
              NIF / DNI PARA SEDE BIZKAIA (CIFRADO)
            </Text>
            <View
              style={[
                styles.box,
                { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.boxSub, { color: colors.textSecondary, marginBottom: 8 }]}>
                {savedDni
                  ? `NIF/DNI guardado actualmente: ${savedDni}`
                  : 'No hay ningún NIF/DNI guardado.'}
              </Text>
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
                maxLength={9}
              />
              <View style={styles.dniButtonsRow}>
                <TouchableOpacity
                  style={[styles.btnPrimary, { backgroundColor: colors.primary }]}
                  onPress={handleSaveDniClick}
                >
                  <Text style={[styles.btnPrimaryText, { color: colors.primaryText }]}>
                    Guardar NIF
                  </Text>
                </TouchableOpacity>
                {!!savedDni && (
                  <TouchableOpacity
                    style={[
                      styles.btnDanger,
                      { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
                    ]}
                    onPress={handleClearDniClick}
                  >
                    <Text style={[styles.btnDangerText, { color: colors.danger }]}>Borrar</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Versión y Actualizaciones */}
            <Text style={[styles.sectionLabel, { color: colors.textMuted, marginTop: 16 }]}>
              APLICACIÓN
            </Text>
            <View
              style={[
                styles.box,
                { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
              ]}
            >
              <View style={styles.rowBetween}>
                <Text style={[styles.boxTitle, { color: colors.text }]}>
                  GeoCatastro v{appVersion}
                </Text>
                <TouchableOpacity
                  style={[
                    styles.btnUpdate,
                    { backgroundColor: colors.primaryBg, borderColor: colors.primaryBorder },
                  ]}
                  onPress={() => checkAppUpdate(appVersion, true)}
                >
                  <Text style={[styles.btnUpdateText, { color: colors.primary }]}>
                    🔄 Comprobar
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>

          <TouchableOpacity
            style={[styles.btnCloseFooter, { backgroundColor: colors.primary }]}
            onPress={onClose}
          >
            <Text style={[styles.btnCloseFooterText, { color: colors.primaryText }]}>Cerrar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  card: {
    borderRadius: 16,
    width: '100%',
    maxWidth: 420,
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
  sectionLabel: {
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  themeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  themePill: {
    width: '48%',
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  themePillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  box: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  boxTitle: {
    fontSize: 13,
    fontWeight: 'bold',
  },
  boxSub: {
    fontSize: 11,
    marginTop: 2,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    fontWeight: 'bold',
    letterSpacing: 1.5,
    textAlign: 'center',
  },
  dniButtonsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  btnPrimary: {
    flex: 2,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  btnPrimaryText: {
    fontWeight: 'bold',
    fontSize: 12,
  },
  btnDanger: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  btnDangerText: {
    fontWeight: 'bold',
    fontSize: 12,
  },
  btnUpdate: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  btnUpdateText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  btnCloseFooter: {
    marginTop: 16,
    paddingVertical: 11,
    borderRadius: 8,
    alignItems: 'center',
  },
  btnCloseFooterText: {
    fontWeight: 'bold',
    fontSize: 13,
  },
});

export default SettingsModal;
