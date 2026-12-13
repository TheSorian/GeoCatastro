import React from 'react';
import { StyleSheet, View, Text, TextInput } from 'react-native';
import { useAppTheme } from '../../utils/theme';
import { Button, Icon, ModalSheet } from '../../design';
import { RADIUS, SPACING, TYPOGRAPHY } from '../../design/tokens';

/** Petición del NIF para la Sede de Bizkaia. Migrado a ModalSheet. */
const DniModal = ({ visible, onClose, dniInput, setDniInput, onSaveDni }) => {
  const { colors } = useAppTheme();

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title="NIF / DNI del solicitante"
      subtitle="La Sede de Bizkaia lo exige para emitir la ficha"
      icon="security"
      heightRatio={0.52}
      footer={
        <View style={styles.footer}>
          <Button title="Cancelar" variant="secondary" onPress={onClose} style={styles.flex} />
          <Button
            title="Guardar y abrir"
            icon="document"
            onPress={() => onSaveDni(dniInput)}
            disabled={!String(dniInput || '').trim()}
            style={styles.flex2}
          />
        </View>
      }
      testID="dni-modal"
    >
      <View style={styles.content}>
        <View
          style={[
            styles.infoBox,
            { backgroundColor: colors.primaryBg, borderColor: colors.primaryBorder },
          ]}
        >
          <Icon name="lock" size={18} color={colors.primary} />
          <Text style={[TYPOGRAPHY.caption, styles.infoText, { color: colors.textSecondary }]}>
            Se guarda cifrado en el dispositivo con Expo SecureStore y solo se usa para
            autorrellenar el formulario oficial de Bizkaia.
          </Text>
        </View>

        <TextInput
          style={[
            styles.input,
            { borderColor: colors.primary, backgroundColor: colors.inputBg, color: colors.text },
          ]}
          placeholder="Ej: 12345678Z"
          placeholderTextColor={colors.textMuted}
          value={dniInput}
          onChangeText={setDniInput}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={9}
          accessibilityLabel="NIF o DNI"
        />
      </View>
    </ModalSheet>
  );
};

const styles = StyleSheet.create({
  content: { paddingHorizontal: SPACING.lg, gap: SPACING.md },
  infoBox: {
    flexDirection: 'row',
    gap: SPACING.sm,
    alignItems: 'flex-start',
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACING.md,
  },
  infoText: { flex: 1 },
  input: {
    height: 52,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 2,
    textAlign: 'center',
  },
  footer: { flexDirection: 'row', gap: SPACING.sm, paddingBottom: SPACING.md },
  flex: { flex: 1 },
  flex2: { flex: 1.4 },
});

export default DniModal;
