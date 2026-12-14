import React, { useMemo } from 'react';
import {
  StyleSheet,
  View,
  TextInput,
  Text,
  Pressable,
  ScrollView,
  FlatList,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../utils/theme';
import { Button, Chip, EmptyState, Icon, IconButton, ListRow, SectionHeader } from '../../design';
import { ELEVATION, RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '../../design/tokens';

/** Devuelve el modo de la cabecera según el ancho disponible. */
export function getHeaderLayout(width) {
  return {
    compact: width < 430,
    hideTitle: width < 380,
  };
}

const REGIONS = [
  { key: 'ES', label: 'Estado' },
  { key: 'NA', label: 'Navarra' },
  { key: 'VI', label: 'Álava' },
  { key: 'BI', label: 'Bizkaia' },
  { key: 'SS', label: 'Gipuzkoa' },
];

/**
 * Buscador superior estilo Material 3.
 *
 * - Campo con icono de lupa y botón de limpiar real.
 * - Selector de región como chips.
 * - Recientes y sugerencias con ListRow del sistema de diseño.
 * - Estado vacío cuando no hay historial.
 */

/** Clasifica una búsqueda reciente para pintar el icono correcto. */
function classifyRecent(text) {
  const clean = String(text || '')
    .trim()
    .toUpperCase();
  if (/^[A-Z0-9]{13,20}$/.test(clean) && !clean.includes(' ')) return 'parcel';
  if (/^-?\d+([.,]\d+)?\s*[,;]\s*-?\d+/.test(clean)) return 'pin';
  if (/^\d{5}\b/.test(clean)) return 'pin';
  if (/(POL|PARC|POLIGONO|PARCELA)/.test(clean)) return 'parcelRustic';
  return 'search';
}

const SearchBar = ({
  query,
  setQuery,
  onSearchTextChange,
  onExecuteSearch,
  onClearInput,
  suggestions,
  onSelectSuggestion,
  recentSearches = [],
  showRecent,
  setShowRecent,
  onRemoveRecentSearch,
  onClearAllRecent,
  loading,
  selectedRegion,
  onChangeRegion,
  onOpenRusticModal,
  onOpenFavoritesModal,
  onOpenSettingsModal,
  onOpenRecentModal,
}) => {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors } = useAppTheme();

  // La cabecera tiene que caber en móviles estrechos: con el título a 18 px y
  // los chips grandes, el botón de ajustes se salía del contenedor.
  const { compact, hideTitle } = getHeaderLayout(width);

  const isRCInput = useMemo(() => {
    const clean = (query || '').trim().toUpperCase();
    return clean.length >= 13 && !clean.includes(' ') && /^[A-Z0-9]+$/.test(clean);
  }, [query]);

  const showEmptyRecent =
    showRecent && recentSearches.length === 0 && !suggestions.length && !loading;

  return (
    <View
      style={[
        styles.container,
        ELEVATION.md,
        {
          top: Math.max(insets.top + SPACING.sm, 12),
          padding: compact ? SPACING.sm : SPACING.md,
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: colors.mode === 'contrast' ? 1.5 : StyleSheet.hairlineWidth,
        },
      ]}
    >
      {/* Cabecera */}
      <View style={styles.header}>
        <View style={[styles.brand, compact && styles.brandCompact]}>
          <View style={[styles.logoBubble, { backgroundColor: colors.primaryBg }]}>
            <Icon name="logo" size={18} color={colors.primary} />
          </View>
          {!hideTitle && (
            <Text
              numberOfLines={1}
              style={[
                TYPOGRAPHY.heading,
                styles.brandTitle,
                { color: colors.text, fontSize: compact ? 16 : 18 },
              ]}
            >
              GeoCatastro
            </Text>
          )}
        </View>

        <View style={styles.headerActions}>
          <Chip
            icon="parcelRustic"
            label="Rústica"
            tone="primary"
            size={compact ? 'sm' : 'md'}
            onPress={onOpenRusticModal}
            accessibilityLabel="Búsqueda rústica por polígono y parcela"
            style={styles.headerChip}
          />
          <Chip
            icon="favorite"
            label="Favoritos"
            tone="warning"
            size={compact ? 'sm' : 'md'}
            onPress={onOpenFavoritesModal}
            accessibilityLabel="Abrir favoritos"
            style={styles.headerChip}
          />
          <IconButton
            icon="settings"
            size={TOUCH_TARGET}
            iconSize={20}
            variant="surface"
            onPress={onOpenSettingsModal}
            accessibilityLabel="Ajustes"
            style={styles.settingsBtn}
          />
        </View>
      </View>

      {/* Campo de búsqueda */}
      <View style={styles.inputRow}>
        <View
          style={[
            styles.inputBox,
            { backgroundColor: colors.inputBg, borderColor: colors.borderStrong },
          ]}
        >
          <Icon name="search" size={19} color={colors.textMuted} />
          <TextInput
            style={[styles.input, { color: colors.text }]}
            placeholder="Dirección, calle y nº, referencia…"
            placeholderTextColor={colors.textMuted}
            value={query}
            onChangeText={onSearchTextChange}
            onFocus={() => {
              if ((query || '').trim().length === 0) setShowRecent(true);
            }}
            onSubmitEditing={onExecuteSearch}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="characters"
            accessibilityLabel="Buscar parcela"
          />
          {query.length > 0 && (
            <IconButton
              icon="close"
              size={30}
              iconSize={16}
              variant="plain"
              onPress={onClearInput}
              accessibilityLabel="Borrar texto de búsqueda"
            />
          )}
        </View>

        <Button title="Buscar" onPress={onExecuteSearch} style={styles.searchBtn} />
      </View>

      {/* Selector de región cuando parece una referencia catastral */}
      {isRCInput && (
        <View style={styles.regionWrap}>
          <Text style={[TYPOGRAPHY.label, { color: colors.textMuted }]}>
            BUSCAR ESTA REFERENCIA EN
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.regionRow}
          >
            {REGIONS.map((reg) => (
              <Chip
                key={reg.key}
                label={reg.label}
                active={selectedRegion === reg.key}
                onPress={() => onChangeRegion(reg.key)}
                accessibilityLabel={`Buscar en ${reg.label}`}
              />
            ))}
          </ScrollView>
        </View>
      )}

      {loading && (
        <View style={[styles.loadingBox, { backgroundColor: colors.primaryBg }]}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={[TYPOGRAPHY.caption, { color: colors.primary }]}>
            Consultando la Sede del Catastro…
          </Text>
        </View>
      )}

      {/* Recientes */}
      {showRecent && recentSearches.length > 0 && (
        <View style={styles.recentWrap}>
          <SectionHeader
            title="BÚSQUEDAS RECIENTES"
            style={styles.sectionNoPad}
            right={
              <View style={styles.sectionActions}>
                {!!onOpenRecentModal && (
                  <Pressable
                    onPress={onOpenRecentModal}
                    hitSlop={8}
                    accessibilityLabel="Ver parcelas abiertas recientemente"
                  >
                    <Text style={[TYPOGRAPHY.label, { color: colors.primary }]}>Parcelas</Text>
                  </Pressable>
                )}
                <Pressable
                  onPress={onClearAllRecent}
                  hitSlop={8}
                  accessibilityLabel="Borrar todo el historial"
                >
                  <Text style={[TYPOGRAPHY.label, { color: colors.danger }]}>Borrar</Text>
                </Pressable>
              </View>
            }
          />
          <ScrollView style={styles.recentScroll} keyboardShouldPersistTaps="handled">
            {recentSearches.map((item, idx) => (
              <ListRow
                key={`${item}_${idx}`}
                icon={classifyRecent(item)}
                title={item}
                style={styles.recentRow}
                onPress={() => {
                  setQuery(item);
                  setShowRecent(false);
                  onSearchTextChange(item);
                }}
                right={
                  <IconButton
                    icon="close"
                    size={32}
                    iconSize={15}
                    variant="plain"
                    onPress={() => onRemoveRecentSearch(item)}
                    accessibilityLabel={`Quitar ${item} del historial`}
                  />
                }
              />
            ))}
          </ScrollView>
        </View>
      )}

      {/* Estado vacío del historial */}
      {showEmptyRecent && (
        <EmptyState
          compact
          icon="search"
          title="Aún no hay búsquedas"
          description="Prueba con una referencia catastral, una dirección o unas coordenadas."
        />
      )}

      {/* Sugerencias */}
      {suggestions.length > 0 && (
        <FlatList
          data={suggestions}
          keyExtractor={(item, idx) => (item.place_id ? item.place_id.toString() : idx.toString())}
          style={styles.suggestions}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <ListRow
              icon={item.isRC ? 'parcel' : 'pin'}
              iconColor={item.isRC ? colors.primary : undefined}
              title={item.display_name}
              onPress={() => onSelectSuggestion(item)}
            />
          )}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 12,
    right: 12,
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    zIndex: 100,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flexShrink: 1,
    minWidth: 0,
  },
  brandCompact: { gap: SPACING.xs },
  brandTitle: { flexShrink: 1 },
  logoBubble: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    flexShrink: 0,
  },
  settingsBtn: { flexShrink: 0 },
  // Chip fija alignSelf: flex-start; en una fila eso lo deja arriba del todo.
  headerChip: { alignSelf: 'center', height: 36, justifyContent: 'center' },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  inputBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    height: TOUCH_TARGET,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: RADIUS.md,
    paddingLeft: SPACING.md,
    paddingRight: SPACING.xs,
  },
  input: { flex: 1, fontSize: 15, paddingVertical: 0 },
  searchBtn: { paddingHorizontal: SPACING.md },
  regionWrap: { marginTop: SPACING.md, gap: SPACING.xs },
  regionRow: { gap: SPACING.xs, paddingVertical: SPACING.xs },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.sm,
  },
  recentWrap: { marginTop: SPACING.xs },
  sectionActions: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  sectionNoPad: { paddingHorizontal: 0 },
  recentScroll: { maxHeight: 190 },
  recentRow: { paddingHorizontal: SPACING.xs, minHeight: TOUCH_TARGET },
  suggestions: { maxHeight: 240, marginTop: SPACING.sm },
});

export default SearchBar;
