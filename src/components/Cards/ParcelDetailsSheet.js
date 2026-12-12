import React, { useMemo } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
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

const ParcelDetailsSheet = ({
  parcelDetails,
  subparcels,
  showSubparcels,
  setShowSubparcels,
  selectedSubparcel,
  setSelectedSubparcel,
  subparcelFilter,
  setSubparcelFilter,
  selectedRegion,
  onChangeRegion,
  isCurrentFavorite = false,
  currentFavoriteData = null,
  cardAnimY,
  panResponder,
  onClose,
  onOpenOfficialFicha,
  onOpenSaveFavoriteModal,
  onCopyToClipboard,
  onExpandCard,
  onResetCardPosition,
}) => {
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();

  const filteredSubparcels = useMemo(() => {
    if (!Array.isArray(subparcels)) return [];
    if (!subparcelFilter) return subparcels;
    const term = subparcelFilter.toLowerCase();
    return subparcels.filter((sub) => {
      const addr = (sub.address || '').toLowerCase();
      const int = (sub.interior || '').toLowerCase();
      const ref = (sub.ref20 || '').toLowerCase();
      return addr.includes(term) || int.includes(term) || ref.includes(term);
    });
  }, [subparcels, subparcelFilter]);

  if (!parcelDetails) return null;

  const utmStr =
    parcelDetails.lat && parcelDetails.lon
      ? formatUtm(parcelDetails.lat, parcelDetails.lon)
      : '';
  const wgsStr =
    parcelDetails.lat && parcelDetails.lon
      ? `${Number(parcelDetails.lat).toFixed(6)}, ${Number(parcelDetails.lon).toFixed(6)}`
      : '';

  const renderSubparcelItem = ({ item: sub }) => {
    const isSelected = selectedSubparcel?.id === sub.id;
    return (
      <View
        style={[
          styles.subparcelItem,
          { borderBottomColor: colors.border },
          isSelected && { backgroundColor: colors.primaryBg },
        ]}
      >
        <TouchableOpacity style={{ flex: 1, marginRight: 6 }} onPress={() => setSelectedSubparcel(sub)}>
          <Text style={[styles.subparcelTitle, { color: colors.text }]}>{sub.interior}</Text>
          <Text style={[styles.subparcelRC, { color: colors.textSecondary }]}>{sub.ref20}</Text>
        </TouchableOpacity>

        <View style={{ flexDirection: 'row', gap: 6 }}>
          <TouchableOpacity
            style={[
              styles.btnMiniFicha,
              { backgroundColor: colors.primaryBg, borderColor: colors.primaryBorder },
            ]}
            onPress={() => onOpenOfficialFicha(sub)}
          >
            <Text style={[styles.btnMiniFichaText, { color: colors.primary }]}>Ficha 🌐</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.copyBtnMini, { backgroundColor: colors.surfaceAlt }]}
            onPress={() => onCopyToClipboard(sub.ref20)}
          >
            <Text style={[styles.copyBtnMiniText, { color: colors.textSecondary }]}>Copiar</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <Animated.View
      style={[
        styles.detailsCard,
        {
          height: windowHeight * 0.76,
          paddingBottom: Math.max(insets.bottom + 12, 20),
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderTopWidth: colors.mode === 'contrast' ? 2 : 0,
          transform: [{ translateY: cardAnimY }],
        },
      ]}
    >
      <View {...panResponder.panHandlers} style={styles.dragHandleContainer}>
        <View style={[styles.dragHandleBar, { backgroundColor: colors.handle }]} />
      </View>

      <View style={[styles.cardHeader, { borderBottomColor: colors.border }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.cardAddress, { color: colors.text }]} numberOfLines={2}>
            {parcelDetails.address}
          </Text>

          {!parcelDetails.noExactBuilding && (
            <View style={{ marginTop: 4 }}>
              <Text style={[styles.cardRefLabel, { color: colors.textMuted }]}>
                Ref. Catastral Base:
              </Text>
              <TouchableOpacity onPress={() => onCopyToClipboard(parcelDetails.refCat)}>
                <Text style={[styles.cardRefValue, { color: colors.primary }]}>
                  {parcelDetails.refCat} 📋
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        <View style={styles.headerRightActions}>
          <TouchableOpacity
            style={[
              styles.favHeaderBtn,
              {
                backgroundColor: isCurrentFavorite ? colors.warning : colors.warningBg,
                borderColor: colors.warningBorder,
              },
            ]}
            onPress={() => onOpenSaveFavoriteModal(currentFavoriteData || parcelDetails)}
          >
            <Text style={styles.favHeaderIcon}>{isCurrentFavorite ? '🌟' : '⭐'}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.closeCardBtn, { backgroundColor: colors.surfaceAlt }]}
            onPress={onClose}
          >
            <Text style={[styles.closeCardBtnText, { color: colors.textSecondary }]}>✕</Text>
          </TouchableOpacity>
        </View>
      </View>

      {!parcelDetails.noExactBuilding ? (
        <>
          <View style={styles.badgeRow}>
            <View style={[styles.badge, { backgroundColor: colors.primaryBg }]}>
              <Text style={[styles.badgeText, { color: colors.primary }]}>
                🏢 {parcelDetails.count} Inmueble(s)
              </Text>
            </View>

            {!!parcelDetails.superficie && (
              <View style={[styles.badge, { backgroundColor: colors.successBg }]}>
                <Text style={[styles.badgeText, { color: colors.success }]}>
                  📐 {parcelDetails.superficie}
                </Text>
              </View>
            )}

            {(parcelDetails.uso || parcelDetails.isRustic !== undefined) && (
              <View style={[styles.badge, { backgroundColor: colors.surfaceAlt }]}>
                <Text style={[styles.badgeText, { color: colors.textSecondary }]}>
                  {parcelDetails.uso
                    ? `🏷️ ${parcelDetails.uso}`
                    : parcelDetails.isRustic
                    ? '🌾 Rústica'
                    : '🏙️ Urbana'}
                </Text>
              </View>
            )}
          </View>

          {!!wgsStr && (
            <TouchableOpacity
              style={[
                styles.coordsBox,
                { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
              ]}
              onPress={() => onCopyToClipboard(utmStr ? `${wgsStr} | ${utmStr}` : wgsStr)}
            >
              <Text style={[styles.coordsText, { color: colors.textSecondary }]} numberOfLines={1}>
                📍 {wgsStr}
                {utmStr ? `  ·  ${utmStr}` : ''} 📋
              </Text>
            </TouchableOpacity>
          )}

          <View style={styles.actionButtonsRow}>
            <TouchableOpacity
              style={[styles.btnPrimary, { backgroundColor: colors.primary }]}
              onPress={() => {
                const isSingle = parcelDetails.count === 1;
                if (isSingle) {
                  const firstSub = subparcels[0] || {};
                  const refToOpen = parcelDetails.ref20 || firstSub.ref20 || parcelDetails.refCat;
                  onOpenOfficialFicha({
                    ...firstSub,
                    ...parcelDetails,
                    refCat: parcelDetails.refCat,
                    ref20: refToOpen,
                  });
                } else {
                  const cleanBase =
                    selectedRegion === 'ES'
                      ? String(parcelDetails.refCat || '').trim().substring(0, 14)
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
                }
              }}
            >
              <Text style={[styles.btnPrimaryText, { color: colors.primaryText }]}>
                {parcelDetails.count === 1
                  ? '📄 Ficha Inmueble'
                  : selectedRegion === 'NA' ||
                    selectedRegion === 'VI' ||
                    selectedRegion === 'BI' ||
                    selectedRegion === 'SS'
                  ? '📄 Ficha Parcela'
                  : '📄 Mapa Parcela'}
              </Text>
            </TouchableOpacity>

            {subparcels.length > 1 && (
              <TouchableOpacity
                style={[
                  styles.btnSecondary,
                  { backgroundColor: colors.primaryBg, borderColor: colors.primaryBorder },
                ]}
                onPress={() => {
                  const nextState = !showSubparcels;
                  setShowSubparcels(nextState);
                  if (nextState) onExpandCard();
                  else onResetCardPosition();
                }}
              >
                <Text style={[styles.btnSecondaryText, { color: colors.primary }]}>
                  {showSubparcels ? '▲ Inmuebles' : '▼ Inmuebles'}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[
                styles.btnNavigate,
                { backgroundColor: colors.successBg, borderColor: colors.successBorder },
              ]}
              onPress={() =>
                openGpsNavigation(
                  parcelDetails.lat,
                  parcelDetails.lon,
                  parcelDetails.address || 'Parcela'
                )
              }
            >
              <Text style={styles.btnNavigateText}>📍</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.btnShare,
                { backgroundColor: colors.surfaceAlt, borderColor: colors.borderStrong },
              ]}
              onPress={() => shareParcelSummary(parcelDetails, selectedRegion)}
            >
              <Text style={styles.btnNavigateText}>📤</Text>
            </TouchableOpacity>
          </View>

          {/* Lista Desplegable de Subparcelas / Pisos con FlatList */}
          {showSubparcels && subparcels.length > 1 && (
            <View style={styles.subparcelsContainer}>
              <Text style={[styles.subparcelsHeader, { color: colors.textSecondary }]}>
                Selecciona un inmueble para abrir su Ficha:
              </Text>

              <TextInput
                style={[
                  styles.subparcelFilterInput,
                  {
                    borderColor: colors.borderStrong,
                    backgroundColor: colors.inputBg,
                    color: colors.text,
                  },
                ]}
                placeholder="Filtrar por portal, calle, planta, ref..."
                placeholderTextColor={colors.textMuted}
                value={subparcelFilter}
                onChangeText={setSubparcelFilter}
              />

              <FlatList
                data={filteredSubparcels}
                keyExtractor={(item, idx) => `${item.id || item.ref20 || 'sub'}_${idx}`}
                renderItem={renderSubparcelItem}
                style={styles.subparcelsScroll}
                nestedScrollEnabled={true}
                keyboardShouldPersistTaps="handled"
                initialNumToRender={15}
                maxToRenderPerBatch={20}
              />
            </View>
          )}
        </>
      ) : (
        <View style={{ marginTop: 10 }}>
          <Text style={[styles.hintText, { color: colors.textSecondary }]}>
            💡 ¿No se detecta edificio o deseas consultar en otro Catastro?
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
            {[
              { key: 'ES', label: '🇪🇸 Estado' },
              { key: 'NA', label: '🔴 Navarra' },
              { key: 'VI', label: '🟣 Álava' },
              { key: 'BI', label: '🔴 Bizkaia' },
              { key: 'SS', label: '🔵 Gipuzkoa' },
            ]
              .filter((r) => r.key !== selectedRegion)
              .map((r) => (
                <TouchableOpacity
                  key={r.key}
                  style={[
                    styles.btnSecondary,
                    {
                      paddingHorizontal: 12,
                      marginRight: 6,
                      backgroundColor: colors.primaryBg,
                      borderColor: colors.primaryBorder,
                    },
                  ]}
                  onPress={() => onChangeRegion(r.key)}
                >
                  <Text style={[styles.btnSecondaryText, { color: colors.primary }]}>
                    {r.label}
                  </Text>
                </TouchableOpacity>
              ))}
          </ScrollView>
        </View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  detailsCard: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    elevation: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    zIndex: 150,
  },
  dragHandleContainer: {
    width: '100%',
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dragHandleBar: {
    width: 44,
    height: 5,
    borderRadius: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
  },
  cardAddress: {
    fontSize: 15,
    fontWeight: 'bold',
    lineHeight: 20,
  },
  cardRefLabel: {
    fontSize: 11,
    marginTop: 3,
  },
  cardRefValue: {
    fontSize: 13,
    fontWeight: 'bold',
    fontFamily: 'monospace',
    marginTop: 1,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 8,
  },
  favHeaderBtn: {
    padding: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  favHeaderIcon: {
    fontSize: 14,
  },
  closeCardBtn: {
    padding: 6,
    borderRadius: 16,
  },
  closeCardBtnText: {
    fontSize: 13,
    fontWeight: 'bold',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
    marginBottom: 4,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  coordsBox: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginTop: 4,
  },
  coordsText: {
    fontSize: 10,
    fontFamily: 'monospace',
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  btnPrimary: {
    flex: 2,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimaryText: {
    fontWeight: 'bold',
    fontSize: 13,
  },
  btnSecondary: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  btnSecondaryText: {
    fontWeight: 'bold',
    fontSize: 12,
  },
  btnNavigate: {
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  btnShare: {
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  btnNavigateText: {
    fontSize: 16,
  },
  subparcelsContainer: {
    marginTop: 10,
    flex: 1,
  },
  subparcelsHeader: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  subparcelFilterInput: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    marginBottom: 8,
  },
  subparcelsScroll: {
    flex: 1,
  },
  subparcelItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderRadius: 6,
  },
  subparcelTitle: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  subparcelRC: {
    fontSize: 11,
    fontFamily: 'monospace',
    marginTop: 2,
  },
  btnMiniFicha: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  btnMiniFichaText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  copyBtnMini: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  copyBtnMiniText: {
    fontSize: 11,
  },
  hintText: {
    fontSize: 12,
    fontStyle: 'italic',
  },
});

export default ParcelDetailsSheet;
