import React from 'react';
import { StyleSheet, View, Text, ScrollView, Switch, Pressable } from 'react-native';
import { useAppTheme } from '../../utils/theme';
import { Button, Icon, ModalSheet, SectionHeader } from '../../design';
import { RADIUS, SPACING, TYPOGRAPHY, TOUCH_TARGET } from '../../design/tokens';

/**
 * Capas del mapa. Migrado al ModalSheet común:
 * una sola animación, gesto de arrastre y cabecera coherente.
 *
 * No se toca ni la lista de capas ni las teselas: sólo la presentación.
 */

const PNOA_HIST_YEARS = [
  { key: 'PNOA2020', label: '2020' },
  { key: 'PNOA2015', label: '2015' },
  { key: 'PNOA2010', label: '2010' },
  { key: 'PNOA2006', label: '2006' },
];

const BASE_LAYERS = [
  { key: 'osm', icon: 'map', label: 'Callejero (OSM)', hint: 'Vías y servicios' },
  { key: 'ign_base', icon: 'land', label: 'Topográfico (IGN)', hint: 'Relieve y curvas' },
  { key: 'ign_pnoa', icon: 'satellite', label: 'Ortofoto PNOA', hint: 'Vuelo más reciente' },
  { key: 'esri_sat', icon: 'satellite', label: 'Satélite (Esri)', hint: 'Imagen mundial' },
  { key: 'ign_pnoa_hist', icon: 'history', label: 'PNOA Histórico', hint: 'Comparar 2006–2020' },
];

const OVERLAYS = {
  catastro: { icon: 'parcel', title: 'Catastro', sub: 'Lindes y parcelas oficiales' },
  sigpac: { icon: 'parcelRustic', title: 'SIGPAC', sub: 'Recintos y usos agrícolas (MAPA)' },
  mdt: { icon: 'land', title: 'Curvas de nivel', sub: 'Altimetría y relieve (IGN MDT)' },
  labels: { icon: 'map', title: 'Rotulación de calles', sub: 'Toponimia sobre ortofoto (IGN)' },
  favorites: {
    icon: 'favorite',
    title: 'Pines de favoritos',
    sub: 'Tus fincas guardadas en el mapa',
  },
};

const LayersModal = ({
  visible,
  onClose,
  activeBaseLayer,
  onSelectBaseLayer,
  pnoaHistYear = 'PNOA2010',
  onSelectPnoaHistYear,
  catastroVisible,
  onToggleCatastro,
  catastroOpacity,
  onSetCatastroOpacity,
  ignLabelsVisible,
  onToggleIgnLabels,
  sigpacVisible,
  onToggleSigpac,
  sigpacOpacity = 0.75,
  onSetSigpacOpacity,
  mdtVisible,
  onToggleMdt,
  showFavoritesOnMap,
  onToggleFavoritesOnMap,
}) => {
  const { colors } = useAppTheme();

  const renderBaseLayer = (layer) => {
    const active = activeBaseLayer === layer.key;
    return (
      <Pressable
        key={layer.key}
        onPress={() => onSelectBaseLayer(layer.key)}
        accessibilityRole="radio"
        accessibilityState={{ selected: Boolean(active) }}
        accessibilityLabel={`${active ? 'Seleccionada' : 'Seleccionar'} ${layer.label}`}
        style={({ pressed }) => [
          styles.baseCard,
          {
            backgroundColor: active ? colors.primaryBg : colors.surfaceAlt,
            borderColor: active ? colors.primary : colors.border,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <Icon name={layer.icon} size={24} color={active ? colors.primary : colors.textSecondary} />
        <Text
          numberOfLines={1}
          style={[
            TYPOGRAPHY.label,
            styles.baseCardLabel,
            { color: active ? colors.primary : colors.textSecondary },
          ]}
        >
          {layer.label}
        </Text>
        <Text numberOfLines={1} style={[styles.baseCardHint, { color: colors.textMuted }]}>
          {layer.hint}
        </Text>
        {active && (
          <View style={styles.baseCheck}>
            <Icon name="check" size={14} color={colors.primary} />
          </View>
        )}
      </Pressable>
    );
  };

  const renderOpacity = (value, onChange, label) => (
    <View style={[styles.opacityBlock, { borderTopColor: colors.border }]}>
      <View style={styles.opacityHeader}>
        <Text style={[TYPOGRAPHY.label, { color: colors.textMuted }]}>{label}</Text>
        <Text style={[TYPOGRAPHY.label, { color: colors.text }]}>{Math.round(value * 100)}%</Text>
      </View>
      <View style={styles.opacityRow}>
        {[0.25, 0.5, 0.75, 1].map((val) => {
          const active = value === val;
          return (
            <Button
              key={val}
              title={`${Math.round(val * 100)}`}
              size="sm"
              variant={active ? 'primary' : 'secondary'}
              onPress={() => onChange?.(val)}
              accessibilityLabel={`Opacidad ${Math.round(val * 100)} por ciento`}
              style={styles.opacityBtn}
            />
          );
        })}
      </View>
    </View>
  );

  const renderOverlay = (key, visibleValue, onToggle, extra) => {
    const conf = OVERLAYS[key];
    return (
      <View
        style={[
          styles.overlayCard,
          { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
        ]}
      >
        <View style={styles.overlayRow}>
          <View style={[styles.overlayIcon, { backgroundColor: colors.surface }]}>
            <Icon
              name={conf.icon}
              size={18}
              color={visibleValue ? colors.primary : colors.textSecondary}
            />
          </View>
          <View style={styles.overlayText}>
            <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.text }]}>{conf.title}</Text>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>{conf.sub}</Text>
          </View>
          <Switch
            value={visibleValue}
            onValueChange={onToggle}
            trackColor={{ false: colors.borderStrong, true: colors.primaryBorder }}
            thumbColor={visibleValue ? colors.primary : colors.surface}
            accessibilityLabel={`Mostrar u ocultar ${conf.title}`}
          />
        </View>
        {!!extra && visibleValue && extra}
      </View>
    );
  };

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title="Capas del mapa"
      subtitle="Elige el fondo y lo que quieres superponer"
      icon="layers"
      heightRatio={0.86}
      footer={<Button title="Listo" onPress={onClose} fullWidth />}
      testID="layers-modal"
    >
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <SectionHeader title="MAPA BASE" style={styles.noPad} />
        <View style={styles.baseGrid}>{BASE_LAYERS.map(renderBaseLayer)}</View>

        {activeBaseLayer === 'ign_pnoa_hist' && (
          <View
            style={[
              styles.yearBox,
              { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
            ]}
          >
            <Text style={[TYPOGRAPHY.label, { color: colors.textMuted }]}>AÑO DEL VUELO</Text>
            <View style={styles.yearRow}>
              {PNOA_HIST_YEARS.map((year) => (
                <Button
                  key={year.key}
                  title={year.label}
                  size="sm"
                  variant={pnoaHistYear === year.key ? 'primary' : 'secondary'}
                  onPress={() => onSelectPnoaHistYear?.(year.key)}
                  accessibilityLabel={`Ortofoto histórica del año ${year.label}`}
                  style={styles.yearBtn}
                />
              ))}
            </View>
          </View>
        )}

        <SectionHeader title="CAPAS SUPERPUESTAS" style={styles.overlaySection} />

        {renderOverlay(
          'catastro',
          catastroVisible,
          onToggleCatastro,
          renderOpacity(catastroOpacity, onSetCatastroOpacity, 'OPACIDAD DEL CATASTRO')
        )}

        {renderOverlay(
          'sigpac',
          sigpacVisible,
          onToggleSigpac,
          renderOpacity(sigpacOpacity, onSetSigpacOpacity, 'OPACIDAD SIGPAC')
        )}

        {renderOverlay('mdt', mdtVisible, onToggleMdt)}
        {renderOverlay('labels', ignLabelsVisible, onToggleIgnLabels)}
        {renderOverlay('favorites', showFavoritesOnMap, onToggleFavoritesOnMap)}

        <View style={styles.noteRow}>
          <Icon name="info" size={15} color={colors.textMuted} />
          <Text style={[TYPOGRAPHY.caption, styles.noteText, { color: colors.textMuted }]}>
            Las capas oficiales se cargan en directo desde los servicios del Catastro, IGN, SIGPAC y
            los catastros forales.
          </Text>
        </View>
      </ScrollView>
    </ModalSheet>
  );
};

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: SPACING.lg, paddingBottom: SPACING.xxl },
  noPad: { paddingHorizontal: 0, paddingTop: SPACING.sm },
  baseGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  baseCard: {
    width: '48%',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    gap: 3,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.sm,
    minHeight: 88,
    justifyContent: 'center',
  },
  baseCardLabel: { textAlign: 'center', fontSize: 12 },
  baseCardHint: { fontSize: 10, textAlign: 'center' },
  baseCheck: { position: 'absolute', top: 6, right: 6 },
  yearBox: {
    marginTop: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  yearRow: { flexDirection: 'row', gap: SPACING.xs },
  yearBtn: { flex: 1, paddingHorizontal: SPACING.xs },
  overlaySection: { paddingHorizontal: 0, marginTop: SPACING.lg },
  overlayCard: {
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
  },
  overlayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: TOUCH_TARGET,
  },
  overlayIcon: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayText: { flex: 1 },
  opacityBlock: {
    marginTop: SPACING.sm,
    paddingTop: SPACING.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  opacityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.xs,
  },
  opacityRow: { flexDirection: 'row', gap: SPACING.xs },
  opacityBtn: { flex: 1, paddingHorizontal: SPACING.xs },
  noteRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    alignItems: 'flex-start',
    marginTop: SPACING.md,
  },
  noteText: { flex: 1 },
});

export default LayersModal;
