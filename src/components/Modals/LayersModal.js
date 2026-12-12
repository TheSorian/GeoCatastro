import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  Switch,
} from 'react-native';
import { useAppTheme } from '../../utils/theme';

const PNOA_HIST_YEARS = [
  { key: 'PNOA2020', label: '2020' },
  { key: 'PNOA2015', label: '2015' },
  { key: 'PNOA2010', label: '2010' },
  { key: 'PNOA2006', label: '2006' },
];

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

  const renderBaseCard = (key, icon, label) => {
    const active = activeBaseLayer === key;
    return (
      <TouchableOpacity
        key={key}
        style={[
          styles.baseLayerCard,
          { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
          active && { borderColor: colors.primary, backgroundColor: colors.primaryBg },
        ]}
        onPress={() => onSelectBaseLayer(key)}
      >
        <Text style={styles.baseLayerIcon}>{icon}</Text>
        <Text
          style={[
            styles.baseLayerText,
            { color: colors.textSecondary },
            active && { color: colors.primary, fontWeight: 'bold' },
          ]}
        >
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <Modal visible={visible} transparent={true} animationType="fade" onRequestClose={onClose}>
      <View style={[styles.modalBackdrop, { backgroundColor: colors.backdrop }]}>
        <View style={[styles.layersModalCard, { backgroundColor: colors.surface }]}>
          <View style={styles.layersModalHeader}>
            <Text style={[styles.layersModalTitle, { color: colors.text }]}>🥞 Capas del Mapa</Text>
            <TouchableOpacity onPress={onClose} style={styles.modalCloseBtn}>
              <Text style={[styles.modalCloseBtnText, { color: colors.textMuted }]}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: 460 }} showsVerticalScrollIndicator={false}>
            <Text style={[styles.layersSectionTitle, { color: colors.textMuted }]}>MAPA BASE</Text>
            <View style={styles.baseLayersGrid}>
              {renderBaseCard('osm', '🗺️', 'Callejero (OSM)')}
              {renderBaseCard('ign_base', '🇪🇸', 'Topográfico (IGN)')}
              {renderBaseCard('ign_pnoa', '🛰️', 'Ortofoto PNOA (IGN)')}
              {renderBaseCard('esri_sat', '🌍', 'Satélite (Esri)')}
              {renderBaseCard('ign_pnoa_hist', '🕰️', 'PNOA Histórico')}
            </View>

            {activeBaseLayer === 'ign_pnoa_hist' && (
              <View
                style={[
                  styles.overlayItemBox,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderColor: colors.border,
                    marginTop: 10,
                  },
                ]}
              >
                <Text style={[styles.opacityLabel, { color: colors.textSecondary }]}>
                  Año de Ortofoto Histórica IGN:
                </Text>
                <View style={styles.opacityPillsRow}>
                  {PNOA_HIST_YEARS.map((item) => {
                    const active = pnoaHistYear === item.key;
                    return (
                      <TouchableOpacity
                        key={item.key}
                        style={[
                          styles.opacityPill,
                          { backgroundColor: colors.border },
                          active && { backgroundColor: colors.primary },
                        ]}
                        onPress={() => onSelectPnoaHistYear?.(item.key)}
                      >
                        <Text
                          style={[
                            styles.opacityPillText,
                            { color: colors.textSecondary },
                            active && { color: colors.primaryText, fontWeight: 'bold' },
                          ]}
                        >
                          {item.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            <Text style={[styles.layersSectionTitle, { color: colors.textMuted, marginTop: 16 }]}>
              CAPAS SUPERPUESTAS
            </Text>

            {/* Catastro */}
            <View
              style={[
                styles.overlayItemBox,
                { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
              ]}
            >
              <View style={styles.overlayItemRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.overlayItemTitle, { color: colors.text }]}>🏛️ Catastro</Text>
                  <Text style={[styles.overlayItemSub, { color: colors.textMuted }]}>
                    Lindes y parcelas oficiales
                  </Text>
                </View>
                <Switch
                  value={catastroVisible}
                  onValueChange={onToggleCatastro}
                  trackColor={{ false: colors.borderStrong, true: colors.primaryBorder }}
                  thumbColor={catastroVisible ? colors.primary : '#f4f4f4'}
                />
              </View>

              {catastroVisible && (
                <View style={[styles.opacityControlsContainer, { borderTopColor: colors.border }]}>
                  <Text style={[styles.opacityLabel, { color: colors.textSecondary }]}>
                    Opacidad: {Math.round(catastroOpacity * 100)}%
                  </Text>
                  <View style={styles.opacityPillsRow}>
                    {[0.25, 0.5, 0.75, 1.0].map((val) => {
                      const active = catastroOpacity === val;
                      return (
                        <TouchableOpacity
                          key={val}
                          style={[
                            styles.opacityPill,
                            { backgroundColor: colors.border },
                            active && { backgroundColor: colors.primary },
                          ]}
                          onPress={() => onSetCatastroOpacity(val)}
                        >
                          <Text
                            style={[
                              styles.opacityPillText,
                              { color: colors.textSecondary },
                              active && { color: colors.primaryText, fontWeight: 'bold' },
                            ]}
                          >
                            {Math.round(val * 100)}%
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}
            </View>

            {/* SIGPAC */}
            <View
              style={[
                styles.overlayItemBox,
                { backgroundColor: colors.surfaceAlt, borderColor: colors.border, marginTop: 10 },
              ]}
            >
              <View style={styles.overlayItemRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.overlayItemTitle, { color: colors.text }]}>
                    🌾 SIGPAC (Recintos)
                  </Text>
                  <Text style={[styles.overlayItemSub, { color: colors.textMuted }]}>
                    Recintos y usos agrícolas oficiales (MAPA)
                  </Text>
                </View>
                <Switch
                  value={sigpacVisible}
                  onValueChange={onToggleSigpac}
                  trackColor={{ false: colors.borderStrong, true: colors.primaryBorder }}
                  thumbColor={sigpacVisible ? colors.primary : '#f4f4f4'}
                />
              </View>

              {sigpacVisible && (
                <View style={[styles.opacityControlsContainer, { borderTopColor: colors.border }]}>
                  <Text style={[styles.opacityLabel, { color: colors.textSecondary }]}>
                    Opacidad SIGPAC: {Math.round(sigpacOpacity * 100)}%
                  </Text>
                  <View style={styles.opacityPillsRow}>
                    {[0.25, 0.5, 0.75, 1.0].map((val) => {
                      const active = sigpacOpacity === val;
                      return (
                        <TouchableOpacity
                          key={val}
                          style={[
                            styles.opacityPill,
                            { backgroundColor: colors.border },
                            active && { backgroundColor: colors.primary },
                          ]}
                          onPress={() => onSetSigpacOpacity?.(val)}
                        >
                          <Text
                            style={[
                              styles.opacityPillText,
                              { color: colors.textSecondary },
                              active && { color: colors.primaryText, fontWeight: 'bold' },
                            ]}
                          >
                            {Math.round(val * 100)}%
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}
            </View>

            {/* Curvas de Nivel IGN MDT */}
            <View
              style={[
                styles.overlayItemBox,
                { backgroundColor: colors.surfaceAlt, borderColor: colors.border, marginTop: 10 },
              ]}
            >
              <View style={styles.overlayItemRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.overlayItemTitle, { color: colors.text }]}>
                    ⛰️ Curvas de Nivel (IGN MDT)
                  </Text>
                  <Text style={[styles.overlayItemSub, { color: colors.textMuted }]}>
                    Altimetría y relieve del terreno
                  </Text>
                </View>
                <Switch
                  value={mdtVisible}
                  onValueChange={onToggleMdt}
                  trackColor={{ false: colors.borderStrong, true: colors.primaryBorder }}
                  thumbColor={mdtVisible ? colors.primary : '#f4f4f4'}
                />
              </View>
            </View>

            {/* Rotulación IGN */}
            <View
              style={[
                styles.overlayItemBox,
                { backgroundColor: colors.surfaceAlt, borderColor: colors.border, marginTop: 10 },
              ]}
            >
              <View style={styles.overlayItemRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.overlayItemTitle, { color: colors.text }]}>
                    🏷️ Rotulación de Calles (IGN)
                  </Text>
                  <Text style={[styles.overlayItemSub, { color: colors.textMuted }]}>
                    Toponimia y nombres sobre ortofotos
                  </Text>
                </View>
                <Switch
                  value={ignLabelsVisible}
                  onValueChange={onToggleIgnLabels}
                  trackColor={{ false: colors.borderStrong, true: colors.primaryBorder }}
                  thumbColor={ignLabelsVisible ? colors.primary : '#f4f4f4'}
                />
              </View>
            </View>

            {/* Pines de Favoritos */}
            <View
              style={[
                styles.overlayItemBox,
                { backgroundColor: colors.surfaceAlt, borderColor: colors.border, marginTop: 10 },
              ]}
            >
              <View style={styles.overlayItemRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.overlayItemTitle, { color: colors.text }]}>
                    ⭐ Pines de Favoritos
                  </Text>
                  <Text style={[styles.overlayItemSub, { color: colors.textMuted }]}>
                    Muestra tus fincas guardadas en el mapa
                  </Text>
                </View>
                <Switch
                  value={showFavoritesOnMap}
                  onValueChange={onToggleFavoritesOnMap}
                  trackColor={{ false: colors.borderStrong, true: colors.warningBorder }}
                  thumbColor={showFavoritesOnMap ? colors.warning : '#f4f4f4'}
                />
              </View>
            </View>
          </ScrollView>

          <TouchableOpacity
            style={[styles.modalAcceptBtn, { backgroundColor: colors.primary }]}
            onPress={onClose}
          >
            <Text style={[styles.modalAcceptBtnText, { color: colors.primaryText }]}>Aceptar</Text>
          </TouchableOpacity>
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
  layersModalCard: {
    borderRadius: 16,
    width: '100%',
    maxWidth: 420,
    padding: 18,
    elevation: 10,
  },
  layersModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  layersModalTitle: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalCloseBtnText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  layersSectionTitle: {
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 1,
    marginBottom: 8,
  },
  baseLayersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  baseLayerCard: {
    width: '48%',
    borderWidth: 1.5,
    borderRadius: 10,
    padding: 10,
    alignItems: 'center',
  },
  baseLayerIcon: {
    fontSize: 22,
    marginBottom: 4,
  },
  baseLayerText: {
    fontSize: 11,
    textAlign: 'center',
    fontWeight: '500',
  },
  overlayItemBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  overlayItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  overlayItemTitle: {
    fontSize: 13,
    fontWeight: 'bold',
  },
  overlayItemSub: {
    fontSize: 11,
    marginTop: 2,
  },
  opacityControlsContainer: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  opacityLabel: {
    fontSize: 11,
    marginBottom: 6,
    fontWeight: '600',
  },
  opacityPillsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  opacityPill: {
    flex: 1,
    paddingVertical: 5,
    borderRadius: 6,
    alignItems: 'center',
  },
  opacityPillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  modalAcceptBtn: {
    marginTop: 16,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalAcceptBtnText: {
    fontWeight: 'bold',
    fontSize: 13,
  },
});

export default LayersModal;
