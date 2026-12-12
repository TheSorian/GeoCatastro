import React from 'react';
import { StyleSheet, View, Text, Modal, TextInput, TouchableOpacity } from 'react-native';
import { useAppTheme } from '../../utils/theme';

const DniModal = ({ visible, onClose, dniInput, setDniInput, onSaveDni }) => {
  const { colors } = useAppTheme();

  return (
    <Modal visible={visible} transparent={true} animationType="fade" onRequestClose={onClose}>
      <View style={[styles.modalBackdrop, { backgroundColor: colors.backdrop }]}>
        <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>🆔 NIF / DNI Solicitante</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={[styles.closeBtnText, { color: colors.textMuted }]}>✕</Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.description, { color: colors.textSecondary }]}>
            La Sede Oficial de Bizkaia requiere el NIF del solicitante para generar y descargar fichas catastrales oficiales. Se guardará cifrado en tu dispositivo.
          </Text>

          <TextInput
            style={[
              styles.input,
              {
                borderColor: colors.primary,
                backgroundColor: colors.inputBg,
                color: colors.text,
              },
            ]}
            placeholder="Ej: 12345678Z"
            placeholderTextColor={colors.textMuted}
            value={dniInput}
            onChangeText={setDniInput}
            autoCapitalize="characters"
            maxLength={9}
          />

          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.btnCancel, { backgroundColor: colors.surfaceAlt }]}
              onPress={onClose}
            >
              <Text style={[styles.btnCancelText, { color: colors.textSecondary }]}>Cancelar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.btnSave, { backgroundColor: colors.primary }]}
              onPress={() => onSaveDni(dniInput)}
            >
              <Text style={[styles.btnSaveText, { color: colors.primaryText }]}>
                Guardar y Abrir
              </Text>
            </TouchableOpacity>
          </View>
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
    padding: 20,
  },
  modalCard: {
    borderRadius: 16,
    width: '100%',
    maxWidth: 400,
    padding: 20,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  description: {
    fontSize: 13,
    marginVertical: 10,
    lineHeight: 18,
  },
  input: {
    borderWidth: 1.5,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 2,
    textAlign: 'center',
    marginVertical: 10,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  btnCancel: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  btnCancelText: {
    fontWeight: 'bold',
    fontSize: 13,
  },
  btnSave: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  btnSaveText: {
    fontWeight: 'bold',
    fontSize: 13,
  },
});

export default DniModal;
