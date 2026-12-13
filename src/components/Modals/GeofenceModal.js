import React, { useEffect, useState } from 'react';
import { StyleSheet, View, Text, Switch, ScrollView, Platform } from 'react-native';
import { useAppTheme } from '../../utils/theme';
import {
  getGeofenceAvailability,
  getGeofenceSettings,
  isGeofencingActive,
  saveGeofenceSettings,
  startGeofencing,
  stopGeofencing,
} from '../../services/geofencing/geofenceService';
import { Badge, Button, Chip, Icon, ListRow, ModalSheet, useToast } from '../../design';
import { RADIUS, SPACING, TYPOGRAPHY } from '../../design/tokens';

const RADIUS_OPTIONS = [100, 150, 250, 500];

/**
 * Alertas por geocerca (fase 3.5). Solo Android.
 *
 * El plan deja iOS fuera hasta ver uso real; aquí se explica el motivo en
 * lugar de esconder la pantalla, para que no parezca un fallo.
 */
const GeofenceModal = ({ visible, onClose }) => {
  const { colors } = useAppTheme();
  const toast = useToast();
  const availability = getGeofenceAvailability();

  const [enabled, setEnabled] = useState(false);
  const [radius, setRadius] = useState(150);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    (async () => {
      const settings = await getGeofenceSettings();
      const active = await isGeofencingActive();
      setRadius(settings.radius);
      setEnabled(active || settings.enabled);
    })();
  }, [visible]);

  const handleToggle = async (next) => {
    setBusy(true);
    try {
      if (next) {
        const res = await startGeofencing({ radius });
        if (!res.ok) {
          toast.show(res.reason, 'warning', { title: 'No se pudo activar' });
          setEnabled(false);
          await saveGeofenceSettings({ enabled: false, radius, refs: [] });
          return;
        }
        setEnabled(true);
        await saveGeofenceSettings({ enabled: true, radius, refs: [] });
        toast.show(`Vigilando ${res.watched} finca(s) en un radio de ${radius} m.`, 'success', {
          title: 'Alertas activadas',
        });
      } else {
        await stopGeofencing();
        setEnabled(false);
        await saveGeofenceSettings({ enabled: false, radius, refs: [] });
        toast.show('Ya no se avisará al llegar a tus fincas.', 'info');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRadius = async (value) => {
    setRadius(value);
    if (enabled) {
      setBusy(true);
      try {
        await startGeofencing({ radius: value });
        await saveGeofenceSettings({ enabled: true, radius: value, refs: [] });
        toast.show(`Radio actualizado a ${value} m.`, 'success');
      } catch (e) {
        toast.show('No se pudo cambiar el radio.', 'error');
      } finally {
        setBusy(false);
      }
    } else {
      await saveGeofenceSettings({ enabled: false, radius: value, refs: [] });
    }
  };

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title="Alertas de finca"
      subtitle="Aviso al llegar o salir de una parcela guardada"
      icon="notification"
      heightRatio={0.72}
      testID="geofence-modal"
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        {!availability.available ? (
          <View
            style={[
              styles.notice,
              { backgroundColor: colors.warningBg, borderColor: colors.warningBorder },
            ]}
          >
            <Icon name="warning" size={20} color={colors.warning} />
            <Text style={[TYPOGRAPHY.body, styles.noticeText, { color: colors.text }]}>
              {availability.reason}
              {Platform.OS !== 'android'
                ? ' En iOS los permisos de ubicación en segundo plano aún no están implementados.'
                : ''}
            </Text>
          </View>
        ) : (
          <>
            <ListRow
              icon="notification"
              title="Avisar al llegar o salir"
              subtitle="Usa tu ubicación en segundo plano. Consume algo de batería."
              right={
                <Switch
                  value={enabled}
                  onValueChange={handleToggle}
                  disabled={busy}
                  accessibilityLabel="Activar alertas de finca"
                />
              }
            />

            <Text style={[TYPOGRAPHY.label, styles.sectionLabel, { color: colors.textMuted }]}>
              RADIO DE LA ALERTA
            </Text>
            <View style={styles.chipsRow}>
              {RADIUS_OPTIONS.map((value) => (
                <Chip
                  key={value}
                  label={`${value} m`}
                  active={radius === value}
                  onPress={() => handleRadius(value)}
                  disabled={busy}
                />
              ))}
            </View>

            <View
              style={[
                styles.info,
                { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
              ]}
            >
              <Icon name="info" size={16} color={colors.textMuted} />
              <Text style={[TYPOGRAPHY.caption, styles.infoText, { color: colors.textSecondary }]}>
                Se vigilan todas tus fincas favoritas con coordenadas. Las notificaciones son
                locales: nada sale de tu teléfono.
              </Text>
            </View>

            <View style={styles.footerRow}>
              <Badge
                icon={enabled ? 'check' : 'close'}
                label={enabled ? 'Vigilancia activa' : 'Vigilancia desactivada'}
                tone={enabled ? 'success' : 'neutral'}
              />
              {Platform.OS === 'android' && enabled && (
                <Button
                  title="Detener"
                  variant="ghost"
                  size="sm"
                  onPress={() => handleToggle(false)}
                  disabled={busy}
                />
              )}
            </View>
          </>
        )}
      </ScrollView>
    </ModalSheet>
  );
};

const styles = StyleSheet.create({
  scroll: { paddingBottom: SPACING.xl },
  notice: {
    flexDirection: 'row',
    gap: SPACING.sm,
    alignItems: 'flex-start',
    marginHorizontal: SPACING.lg,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  noticeText: { flex: 1 },
  sectionLabel: { marginTop: SPACING.lg, marginBottom: SPACING.sm, paddingHorizontal: SPACING.lg },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
  },
  info: {
    flexDirection: 'row',
    gap: SPACING.sm,
    alignItems: 'flex-start',
    margin: SPACING.lg,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  infoText: { flex: 1 },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
  },
});

export default GeofenceModal;
