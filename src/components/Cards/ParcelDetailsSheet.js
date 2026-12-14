import React, { useMemo, useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  FlatList,
  TextInput,
  Animated,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openGpsNavigation } from '../../utils/navigationLauncher';
import { formatUtm } from '../../utils/coordinates';
import { shareParcelSummary } from '../../utils/parcelShare';
import { useAppTheme } from '../../utils/theme';
import {
  Badge,
  Button,
  Chip,
  Icon,
  IconButton,
  ListRow,
  SectionHeader,
  useToast,
} from '../../design';
import { shareParcelDossier } from '../../services/export/parcelDossier';
import { getSavedMeasurements } from '../../services/storage/measurementsStorage';
import { filterMeasurementsByParcel } from '../../utils/parcelRef';
import { SPACING, TYPOGRAPHY, RADIUS, TOUCH_TARGET, ELEVATION } from '../../design/tokens';

/**
 * Ficha de parcela (pantalla piloto del sistema de diseño).
 *
 * Mantiene intacto el contrato con App.js: sigue siendo una vista animada
 * que se posiciona con `cardAnimY` y se arrastra con el `panResponder`
 * del componente raíz. Lo que cambia es todo el interior: iconos reales,
 * badges y filas del sistema de diseño, jerarquía clara y objetivos táctiles
 * de 44 px.
 */

const REGIONS = [
  { key: 'ES', label: 'Estado', icon: 'pin' },
  { key: 'NA', label: 'Navarra', icon: 'pin' },
  { key: 'VI', label: 'Álava', icon: 'pin' },
  { key: 'BI', label: 'Bizkaia', icon: 'pin' },
  { key: 'SS', label: 'Gipuzkoa', icon: 'pin' },
];

const ParcelDetailsSheet = ({
  parcelDetails,
  subparcels,
  showSubparcels,
  setShowSubparcels,
  selectedSubparcel,
  setSelectedSubparcel,
  onClose,
  onOpenOfficialFicha,
  onOpenSaveFavoriteModal,
  onCopyToClipboard,
  onExpandCard,
  onResetCardPosition,
  cardAnimY,
  panResponder,
  selectedRegion,
  onChangeRegion,
  isCurrentFavorite = false,
  currentFavoriteData = null,
}) => {
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const toast = useToast();
  const [subparcelFilter, setSubparcelFilter] = useState('');
  const [dossierBusy, setDossierBusy] = useState(false);

  const filteredSubparcels = useMemo(() => {
    const list = Array.isArray(subparcels) ? subparcels : [];
    const term = subparcelFilter.trim().toLowerCase();
    if (!term) return list;
    return list.filter((sub) => {
      const haystack = [sub.address, sub.interior, sub.ref20].join(' ').toLowerCase();
      return haystack.includes(term);
    });
  }, [subparcels, subparcelFilter]);

  if (!parcelDetails) return null;

  const utmStr =
    parcelDetails.lat && parcelDetails.lon ? formatUtm(parcelDetails.lat, parcelDetails.lon) : '';
  const wgsStr =
    parcelDetails.lat && parcelDetails.lon
      ? `${Number(parcelDetails.lat).toFixed(6)}, ${Number(parcelDetails.lon).toFixed(6)}`
      : '';

  const openFicha = () => {
    const isSingle = parcelDetails.count === 1;
    if (isSingle) {
      const firstSub = subparcels?.[0] || {};
      const refToOpen = parcelDetails.ref20 || firstSub.ref20 || parcelDetails.refCat;
      onOpenOfficialFicha({
        ...firstSub,
        ...parcelDetails,
        refCat: parcelDetails.refCat,
        ref20: refToOpen,
      });
      return;
    }
    const cleanBase =
      selectedRegion === 'ES'
        ? String(parcelDetails.refCat || '')
            .trim()
            .substring(0, 14)
        : String(parcelDetails.refCat || '').trim();
    onOpenOfficialFicha({
      refCat: cleanBase,
      ref20: '',
      del: parcelDetails.del,
      mun: parcelDetails.mun,
      munName: parcelDetails.munName,
      polCode: parcelDetails.polCode,
      parCode: parcelDetails.parCode,
      subareaCode: '',
      cargo: '',
      isRustic: parcelDetails.isRustic,
    });
  };

  const handleDossier = async () => {
    setDossierBusy(true);
    try {
      // Si la parcela está en favoritos, sus notas/fotos/nombre mandan, pero
      // se completan con los datos oficiales de la ficha abierta (tipo, uso,
      // antigüedad…) que el favorito no guarda.
      const target = currentFavoriteData
        ? { ...parcelDetails, ...currentFavoriteData }
        : parcelDetails;
      // Mediciones propias guardadas que pertenecen a esta parcela. Se leen
      // las referencias de la ficha oficial abierta para no depender de que
      // el favorito las tenga completas.
      const allMeasurements = await getSavedMeasurements();
      const measurements = filterMeasurementsByParcel(allMeasurements, {
        ref20: parcelDetails.ref20 || target.ref20,
        refCat: parcelDetails.refCat || target.refCat,
        id: target.id,
      });
      const res = await shareParcelDossier(target, { region: selectedRegion, measurements });
      if (res.success) {
        const measPart = measurements.length ? ` con ${measurements.length} medición(es)` : '';
        if (res.officialPdf) {
          toast.show(`Dosier PDF${measPart} y ficha oficial preparados.`, 'success', {
            title: 'Dosier de finca',
          });
        } else {
          toast.show(
            `Dosier PDF${measPart} preparado. Esta región no ofrece ficha oficial directa.`,
            'info',
            { title: 'Dosier de finca' }
          );
        }
      } else {
        toast.show(res.message || 'No se pudo preparar el dosier.', 'error');
      }
    } finally {
      setDossierBusy(false);
    }
  };

  const fichaLabel =
    parcelDetails.count === 1
      ? 'Ficha del inmueble'
      : selectedRegion === 'ES'
        ? 'Ver en el mapa'
        : 'Ficha de la parcela';

  return (
    <Animated.View
      style={[
        styles.card,
        ELEVATION.lg,
        {
          height: windowHeight * 0.76,
          paddingBottom: Math.max(insets.bottom + SPACING.md, 20),
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderTopWidth: colors.mode === 'contrast' ? 2 : StyleSheet.hairlineWidth,
          transform: [{ translateY: cardAnimY }],
        },
      ]}
    >
      <View {...panResponder.panHandlers} style={styles.handleZone}>
        <View style={[styles.handle, { backgroundColor: colors.handle }]} />
      </View>

      {/* Cabecera: dirección, referencia y acciones */}
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={[TYPOGRAPHY.title, { color: colors.text }]} numberOfLines={2}>
            {parcelDetails.address}
          </Text>

          {!parcelDetails.noExactBuilding && (
            <Chip
              icon="copy"
              label={String(parcelDetails.refCat || '')}
              tone="primary"
              size="sm"
              onPress={() => onCopyToClipboard(parcelDetails.refCat)}
              accessibilityLabel={`Copiar referencia catastral ${parcelDetails.refCat}`}
              style={styles.refChip}
            />
          )}
        </View>

        <View style={styles.headerActions}>
          <IconButton
            icon={isCurrentFavorite ? 'favorite' : 'favoriteOutline'}
            active={isCurrentFavorite}
            color={isCurrentFavorite ? colors.warning : colors.textSecondary}
            onPress={() => onOpenSaveFavoriteModal(currentFavoriteData || parcelDetails)}
            accessibilityLabel={isCurrentFavorite ? 'Editar favorito' : 'Guardar en favoritos'}
          />
          <IconButton
            icon="close"
            variant="plain"
            onPress={onClose}
            accessibilityLabel="Cerrar ficha"
          />
        </View>
      </View>

      {!parcelDetails.noExactBuilding ? (
        <>
          {/* Badges de datos básicos */}
          <View style={styles.badgeRow}>
            <Badge icon="building" label={`${parcelDetails.count} inmueble(s)`} tone="primary" />
            {!!parcelDetails.superficie && (
              <Badge icon="area" label={parcelDetails.superficie} tone="success" />
            )}
            {!!parcelDetails.uso && <Badge icon="ruler" label={parcelDetails.uso} />}
            <Badge
              icon={parcelDetails.isRustic ? 'parcelRustic' : 'house'}
              label={parcelDetails.isRustic ? 'Rústica' : 'Urbana'}
            />
            {!!parcelDetails.antiguedad && (
              <Badge icon="history" label={`Construida en ${parcelDetails.antiguedad}`} />
            )}
            {!!parcelDetails.coeficiente && (
              <Badge icon="stats" label={`Coef. ${parcelDetails.coeficiente}`} tone="warning" />
            )}
          </View>

          {/* Unidades constructivas del Catastro (solo urbanas) */}
          {parcelDetails.unidadesConstructivas?.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.unitsRow}
            >
              {parcelDetails.unidadesConstructivas.map((u) => (
                <Chip
                  key={u.id}
                  icon="building"
                  size="sm"
                  label={`${u.uso || 'Unidad'}${u.superficie ? ` · ${u.superficie}` : ''}${
                    u.planta ? ` · ${u.planta}` : ''
                  }`}
                />
              ))}
            </ScrollView>
          )}

          {/* Coordenadas copiables */}
          {!!wgsStr && (
            <Chip
              icon="pin"
              label={`${wgsStr}${utmStr ? `  ·  ${utmStr}` : ''}`}
              onPress={() => onCopyToClipboard(utmStr ? `${wgsStr} | ${utmStr}` : wgsStr)}
              accessibilityLabel="Copiar coordenadas de la parcela"
              style={styles.coordsChip}
            />
          )}

          {/* Acción principal a todo el ancho: antes se cortaba el texto («Ver e.») */}
          <Button
            title={fichaLabel}
            icon="document"
            onPress={openFicha}
            fullWidth
            style={styles.actionMain}
          />

          {/* Acciones secundarias */}
          <View style={styles.actionsRow}>
            {subparcels.length > 1 && (
              <Button
                title={showSubparcels ? 'Ocultar' : 'Inmuebles'}
                icon={showSubparcels ? 'chevronDown' : 'chevronRight'}
                variant="secondary"
                onPress={() => {
                  const next = !showSubparcels;
                  setShowSubparcels(next);
                  if (next) onExpandCard?.();
                  else onResetCardPosition?.();
                }}
              />
            )}
            <View style={styles.actionsSpacer} />
            <IconButton
              icon="pin"
              variant="surface"
              active
              color={colors.success}
              onPress={() =>
                openGpsNavigation(
                  parcelDetails.lat,
                  parcelDetails.lon,
                  parcelDetails.address || 'Parcela'
                )
              }
              accessibilityLabel="Cómo llegar"
            />
            <IconButton
              icon="share"
              variant="surface"
              onPress={() => shareParcelSummary(parcelDetails, selectedRegion)}
              accessibilityLabel="Compartir resumen de la parcela"
            />
            <IconButton
              icon={dossierBusy ? 'loading' : 'document'}
              variant="surface"
              onPress={handleDossier}
              disabled={dossierBusy}
              accessibilityLabel="Preparar dosier de la finca"
            />
          </View>

          {/* Lista de inmuebles / subparcelas */}
          {showSubparcels && subparcels.length > 1 && (
            <View style={styles.subparcelsWrap}>
              <SectionHeader
                title="INMUEBLES DE LA FINCA"
                right={
                  <Text style={[TYPOGRAPHY.label, { color: colors.textMuted }]}>
                    {filteredSubparcels.length}/{subparcels.length}
                  </Text>
                }
              />

              <View
                style={[
                  styles.searchBox,
                  { backgroundColor: colors.inputBg, borderColor: colors.border },
                ]}
              >
                <Icon name="search" size={18} color={colors.textMuted} />
                <TextInput
                  style={[styles.searchInput, { color: colors.text }]}
                  placeholder="Portal, calle, planta o referencia"
                  placeholderTextColor={colors.textMuted}
                  value={subparcelFilter}
                  onChangeText={setSubparcelFilter}
                  returnKeyType="search"
                />
                {!!subparcelFilter && (
                  <IconButton
                    icon="close"
                    size={32}
                    iconSize={16}
                    variant="plain"
                    onPress={() => setSubparcelFilter('')}
                    accessibilityLabel="Limpiar filtro"
                  />
                )}
              </View>

              <FlatList
                data={filteredSubparcels}
                keyExtractor={(item, idx) => `${item.id || item.ref20 || 'sub'}_${idx}`}
                style={styles.subparcelsList}
                nestedScrollEnabled
                keyboardShouldPersistTaps="handled"
                initialNumToRender={15}
                maxToRenderPerBatch={20}
                ItemSeparatorComponent={() => (
                  <View style={[styles.separator, { backgroundColor: colors.border }]} />
                )}
                renderItem={({ item: sub }) => {
                  const isSelected = selectedSubparcel?.id === sub.id;
                  return (
                    <ListRow
                      icon={sub.isRustic ? 'parcelRustic' : 'building'}
                      selected={isSelected}
                      title={sub.interior}
                      subtitle={sub.ref20}
                      onPress={() => setSelectedSubparcel(sub)}
                      right={
                        <>
                          <IconButton
                            icon="document"
                            size={36}
                            iconSize={17}
                            variant="surface"
                            onPress={() => onOpenOfficialFicha(sub)}
                            accessibilityLabel={`Abrir ficha de ${sub.ref20}`}
                          />
                          <IconButton
                            icon="copy"
                            size={36}
                            iconSize={17}
                            variant="plain"
                            onPress={() => onCopyToClipboard(sub.ref20)}
                            accessibilityLabel={`Copiar referencia ${sub.ref20}`}
                          />
                        </>
                      }
                    />
                  );
                }}
              />
            </View>
          )}
        </>
      ) : (
        <ScrollView contentContainerStyle={styles.fallbackWrap}>
          <View style={styles.fallbackHint}>
            <Icon name="info" size={18} color={colors.textSecondary} />
            <Text
              style={[TYPOGRAPHY.caption, styles.fallbackText, { color: colors.textSecondary }]}
            >
              No se ha detectado un edificio concreto. Puedes probar el mismo punto en otro
              Catastro:
            </Text>
          </View>
          <View style={styles.regionRow}>
            {REGIONS.filter((r) => r.key !== selectedRegion).map((r) => (
              <Chip key={r.key} icon="pin" label={r.label} onPress={() => onChangeRegion(r.key)} />
            ))}
          </View>
        </ScrollView>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    paddingHorizontal: SPACING.lg,
    zIndex: 150,
  },
  handleZone: {
    paddingVertical: SPACING.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handle: { width: 44, height: 5, borderRadius: RADIUS.pill },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
  headerText: { flex: 1, gap: SPACING.sm },
  refChip: { alignSelf: 'flex-start' },
  headerActions: { flexDirection: 'row', gap: SPACING.xs },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
    marginTop: SPACING.md,
  },
  coordsChip: { marginTop: SPACING.sm },
  unitsRow: { gap: SPACING.xs, paddingTop: SPACING.sm },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.sm,
  },
  actionsSpacer: { flex: 1 },
  actionMain: { marginTop: SPACING.lg },
  subparcelsWrap: { flex: 1, marginTop: SPACING.sm },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.sm,
    paddingHorizontal: SPACING.md,
    height: TOUCH_TARGET,
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 0 },
  subparcelsList: { flex: 1 },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: SPACING.xxl + SPACING.xs },
  fallbackWrap: { padding: SPACING.lg, gap: SPACING.lg },
  fallbackHint: { flexDirection: 'row', gap: SPACING.sm, alignItems: 'flex-start' },
  fallbackText: { flex: 1 },
  regionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
});

export default ParcelDetailsSheet;
