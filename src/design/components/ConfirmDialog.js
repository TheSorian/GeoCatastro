import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useAppTheme } from '../../utils/theme';
import { SPACING, TYPOGRAPHY } from '../tokens';
import ModalSheet from './ModalSheet';
import Button from './Button';

/**
 * Diálogo de confirmación de marca para acciones destructivas.
 * Sustituye a `Alert.alert` con botones cuando queremos estilo propio.
 */
export default function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  destructive = true,
  onConfirm,
  onCancel,
  icon = 'warning',
}) {
  const { colors } = useAppTheme();

  return (
    <ModalSheet
      visible={visible}
      onClose={onCancel}
      heightRatio={0.34}
      showHandle={false}
      title={title}
      icon={icon}
      contentStyle={styles.content}
      footer={
        <View style={styles.actions}>
          <View style={styles.flex}>
            <Button title={cancelLabel} variant="secondary" onPress={onCancel} fullWidth />
          </View>
          <View style={styles.flex}>
            <Button
              title={confirmLabel}
              variant={destructive ? 'danger' : 'primary'}
              onPress={onConfirm}
              fullWidth
            />
          </View>
        </View>
      }
    >
      <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>{message}</Text>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: SPACING.lg },
  actions: { flexDirection: 'row', gap: SPACING.md, paddingBottom: SPACING.md },
  flex: { flex: 1 },
});
