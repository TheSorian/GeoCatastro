import React, { useState, useEffect } from 'react';
import { StyleSheet, View, Text, TextInput, ScrollView } from 'react-native';
import { formatArea, formatDistance } from '../../utils/formatters';
import { useAppTheme } from '../../utils/theme';
import { Badge, Button, ModalSheet, useToast } from '../../design';
import { RADIUS, SPACING, TYPOGRAPHY } from '../../design/tokens';

/** Guardar medición. Migrado a ModalSheet con resumen en badges. */
const SaveMeasurementModal = ({ visible, onClose, measurementData, onSave }) => {
  const { colors } = useAppTheme();
  const toast = useToast();
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (visible && measurementData) {
      const stats = measurementData.stats || {};
      const defaultName =
        measurementData.mode === 'area'
          ? `Polígono ${formatArea(stats.area || 0)}`
          : `Línea ${formatDistance(stats.distance || 0)}`;
      setName(measurementData.name || defaultName);
      setNotes(measurementData.notes || '');
    }
  }, [visible, measurementData]);

  const stats = measurementData?.stats || {};
  const isArea = measurementData?.mode === 'area';
  const linkedParcel = measurementData?.linkedParcel || null;

  const handleSave = () => {
    if (!name.trim()) {
      toast.show('Ponle un nombre a la medición.', 'warning', { title: 'Falta el nombre' });
      return;
    }
    onSave({ ...measurementData, name: name.trim(), notes: notes.trim() });
    onClose();
  };

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title="Guardar medición"
      subtitle="Se guarda solo en este dispositivo"
      icon="save"
      heightRatio={0.7}
      footer={
        <View style={styles.footer}>
          <Button title="Cancelar" variant="secondary" onPress={onClose} style={styles.flex} />
          <Button title="Guardar" icon="save" onPress={handleSave} style={styles.flex2} />
        </View>
      }
      testID="save-measurement-modal"
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View
          style={[
            styles.summary,
            { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
          ]}
        >
          {isArea ? (
            <>
              <Badge icon="area" label={formatArea(stats.area || 0)} tone="primary" />
              <Badge icon="perimeter" label={formatDistance(stats.perimeter || 0)} />
            </>
          ) : (
            <Badge icon="ruler" label={formatDistance(stats.distance || 0)} tone="primary" />
          )}
          <Badge
            icon="pin"
            label={`${stats.pointsCount || measurementData?.points?.length || 0} vértices`}
          />
        </View>

        {!!linkedParcel?.parcelRef && (
          <View
            style={[
              styles.linkBox,
              { backgroundColor: colors.primaryBg, borderColor: colors.primaryBorder },
            ]}
          >
            <Badge
              icon="parcel"
              tone="primary"
              label={`Se asociará a: ${linkedParcel.parcelName || linkedParcel.parcelRef}`}
            />
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
              Aparecerá en el dosier de esa parcela.
            </Text>
          </View>
        )}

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
          placeholder="Vallado finca norte, huerto…"
          placeholderTextColor={colors.textMuted}
          value={name}
          onChangeText={setName}
          accessibilityLabel="Nombre de la medición"
        />

        <Text style={[TYPOGRAPHY.label, styles.label, { color: colors.textMuted }]}>NOTAS</Text>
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
          placeholder="Metros de alambre, tipo de terreno…"
          placeholderTextColor={colors.textMuted}
          value={notes}
          onChangeText={setNotes}
          multiline
          numberOfLines={3}
          accessibilityLabel="Notas de la medición"
        />
      </ScrollView>
    </ModalSheet>
  );
};

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: SPACING.lg, paddingBottom: SPACING.lg },
  summary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
  },
  linkBox: {
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACING.sm,
    marginBottom: SPACING.sm,
    gap: SPACING.xs,
  },
  label: { marginTop: SPACING.md, marginBottom: SPACING.xs },
  input: {
    minHeight: 46,
    borderRadius: RADIUS.sm,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    fontSize: 15,
  },
  textArea: { minHeight: 80, textAlignVertical: 'top' },
  footer: { flexDirection: 'row', gap: SPACING.sm, paddingBottom: SPACING.md },
  flex: { flex: 1 },
  flex2: { flex: 1.4 },
});

export default SaveMeasurementModal;
