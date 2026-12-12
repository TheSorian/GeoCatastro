import React from 'react';
import {
  StyleSheet,
  View,
  TextInput,
  Text,
  TouchableOpacity,
  ScrollView,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../utils/theme';

const SearchBar = ({
  query,
  setQuery,
  onSearchTextChange,
  onExecuteSearch,
  onClearInput,
  suggestions,
  onSelectSuggestion,
  recentSearches,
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
}) => {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();

  const cleanQuery = (query || '').trim().toUpperCase();
  const isRCInput =
    cleanQuery.length >= 13 && !cleanQuery.includes(' ') && /^[A-Z0-9]+$/.test(cleanQuery);

  return (
    <View
      style={[
        styles.searchContainer,
        {
          top: Math.max(insets.top + 8, 12),
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: colors.mode === 'contrast' ? 1.5 : 0,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <Text style={[styles.appTitle, { color: colors.text }]}>🏛️ GeoCatastro</Text>

        <View style={styles.headerButtonsRow}>
          <TouchableOpacity
            style={[
              styles.headerSmallBtn,
              { backgroundColor: colors.primaryBg, borderColor: colors.primaryBorder },
            ]}
            onPress={onOpenRusticModal}
          >
            <Text style={[styles.headerSmallBtnText, { color: colors.primary }]}>🌾 Rústica</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.headerSmallBtn,
              { backgroundColor: colors.warningBg, borderColor: colors.warningBorder },
            ]}
            onPress={onOpenFavoritesModal}
          >
            <Text style={[styles.headerSmallBtnText, { color: colors.warning }]}>⭐ Favoritos</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.headerIconBtn,
              { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
            ]}
            onPress={onOpenSettingsModal}
          >
            <Text style={styles.headerSmallBtnText}>⚙️</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.inputRow}>
        <View style={styles.inputBoxContainer}>
          <TextInput
            style={[
              styles.searchInput,
              {
                borderColor: colors.borderStrong,
                backgroundColor: colors.inputBg,
                color: colors.text,
              },
            ]}
            placeholder="Dirección, Calle y Nº, Ref. Catastral..."
            placeholderTextColor={colors.textMuted}
            value={query}
            onChangeText={onSearchTextChange}
            onFocus={() => {
              if (query.trim().length === 0 && recentSearches.length > 0) {
                setShowRecent(true);
              }
            }}
            onSubmitEditing={onExecuteSearch}
            returnKeyType="search"
          />
          {query.length > 0 && (
            <TouchableOpacity style={styles.clearIconBtn} onPress={onClearInput}>
              <Text style={[styles.clearIconText, { color: colors.textMuted }]}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={[styles.searchButton, { backgroundColor: colors.primary }]}
          onPress={onExecuteSearch}
        >
          <Text style={[styles.searchButtonText, { color: colors.primaryText }]}>Buscar</Text>
        </TouchableOpacity>
      </View>

      {isRCInput && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={[styles.regionSelectorRow, { backgroundColor: colors.surfaceAlt }]}
        >
          {[
            { key: 'ES', label: '🇪🇸 Estado' },
            { key: 'NA', label: '🔴 Navarra' },
            { key: 'VI', label: '🟣 Álava' },
            { key: 'BI', label: '🔴 Bizkaia' },
            { key: 'SS', label: '🔵 Gipuzkoa' },
          ].map((reg) => {
            const active = selectedRegion === reg.key;
            return (
              <TouchableOpacity
                key={reg.key}
                style={[
                  styles.regionBtn,
                  active && [styles.regionBtnActive, { backgroundColor: colors.surface }],
                ]}
                onPress={() => onChangeRegion(reg.key)}
              >
                <Text
                  style={[
                    styles.regionBtnText,
                    { color: colors.textSecondary },
                    active && { color: colors.primary, fontWeight: 'bold' },
                  ]}
                >
                  {reg.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {loading && (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.primary }]}>
            {' '}
            Consultando Sede del Catastro...
          </Text>
        </View>
      )}

      {showRecent && recentSearches.length > 0 && (
        <View style={[styles.recentContainer, { borderTopColor: colors.border }]}>
          <View style={styles.recentHeaderRow}>
            <Text style={[styles.recentHeaderText, { color: colors.textMuted }]}>
              🕒 Búsquedas Recientes
            </Text>
            <TouchableOpacity onPress={onClearAllRecent}>
              <Text style={[styles.recentClearAllText, { color: colors.danger }]}>
                Borrar historial
              </Text>
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.recentScroll} keyboardShouldPersistTaps="handled">
            {recentSearches.map((item, idx) => (
              <View
                key={idx}
                style={[styles.recentRowItem, { borderBottomColor: colors.border }]}
              >
                <TouchableOpacity
                  style={{ flex: 1 }}
                  onPress={() => {
                    setQuery(item);
                    setShowRecent(false);
                    onSearchTextChange(item);
                  }}
                >
                  <Text style={[styles.recentItemText, { color: colors.text }]} numberOfLines={1}>
                    🕒 {item}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ paddingLeft: 8 }}
                  onPress={() => onRemoveRecentSearch(item)}
                >
                  <Text style={[styles.recentDeleteBtn, { color: colors.textMuted }]}>✕</Text>
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        </View>
      )}

      {suggestions.length > 0 && (
        <FlatList
          data={suggestions}
          keyExtractor={(item, idx) => (item.place_id ? item.place_id.toString() : idx.toString())}
          style={[styles.suggestionsList, { borderTopColor: colors.border }]}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.suggestionItem, { borderBottomColor: colors.border }]}
              onPress={() => onSelectSuggestion(item)}
            >
              <Text
                numberOfLines={2}
                style={
                  item.isRC
                    ? [styles.rcSuggestionText, { color: colors.primary }]
                    : [styles.suggestionText, { color: colors.text }]
                }
              >
                {item.display_name}
              </Text>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  searchContainer: {
    position: 'absolute',
    left: 14,
    right: 14,
    padding: 12,
    borderRadius: 14,
    zIndex: 100,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  appTitle: {
    fontWeight: 'bold',
    fontSize: 16,
  },
  headerButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerSmallBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  headerIconBtn: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  headerSmallBtnText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputBoxContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  searchInput: {
    flex: 1,
    height: 42,
    borderWidth: 1,
    paddingLeft: 12,
    paddingRight: 34,
    borderRadius: 8,
    fontSize: 13,
  },
  clearIconBtn: {
    position: 'absolute',
    right: 8,
    padding: 6,
  },
  clearIconText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  searchButton: {
    paddingHorizontal: 14,
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    marginLeft: 8,
  },
  searchButtonText: {
    fontWeight: 'bold',
    fontSize: 13,
  },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  loadingText: {
    fontSize: 12,
    fontWeight: '500',
  },
  regionSelectorRow: {
    flexDirection: 'row',
    marginTop: 10,
    borderRadius: 8,
    padding: 2,
  },
  regionBtn: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 8,
    alignItems: 'center',
    borderRadius: 6,
  },
  regionBtnActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 1,
    elevation: 2,
  },
  regionBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  recentContainer: {
    marginTop: 10,
    borderTopWidth: 1,
    paddingTop: 8,
  },
  recentHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  recentHeaderText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  recentClearAllText: {
    fontSize: 11,
    fontWeight: '600',
  },
  recentScroll: {
    maxHeight: 180,
  },
  recentRowItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  recentItemText: {
    fontSize: 13,
  },
  recentDeleteBtn: {
    fontSize: 14,
    padding: 4,
  },
  suggestionsList: {
    maxHeight: 220,
    marginTop: 8,
    borderTopWidth: 1,
  },
  suggestionItem: {
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  suggestionText: {
    fontSize: 13,
  },
  rcSuggestionText: {
    fontSize: 13,
    fontWeight: 'bold',
  },
});

export default SearchBar;
