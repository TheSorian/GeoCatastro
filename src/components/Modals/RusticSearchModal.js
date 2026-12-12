import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { cadastreService } from '../../services/cadastre/CadastreService';
import { useAppTheme } from '../../utils/theme';

const RusticSearchModal = ({ visible, onClose, onSelectParcel, selectedRegion = 'ES' }) => {
  const { colors } = useAppTheme();
  const [provincia, setProvincia] = useState('');
  const [municipio, setMunicipio] = useState('');
  const [poligono, setPoligono] = useState('');
  const [parcela, setParcela] = useState('');
  const [loading, setLoading] = useState(false);

  const [provincesList, setProvincesList] = useState([]);
  const [filteredProvinces, setFilteredProvinces] = useState([]);
  const [showProvList, setShowProvList] = useState(false);

  const [municipalitiesList, setMunicipalitiesList] = useState([]);
  const [filteredMunicipalities, setFilteredMunicipalities] = useState([]);
  const [showMuniList, setShowMuniList] = useState(false);

  const muniTimerRef = useRef(null);

  useEffect(() => {
    if (visible) {
      cadastreService
        .getProvincias(selectedRegion)
        .then((list) => setProvincesList(list || []))
        .catch(() => {});
    }
  }, [visible, selectedRegion]);

  // Debounce al escribir provincia + limpieza al desmontar
  useEffect(() => {
    if (muniTimerRef.current) clearTimeout(muniTimerRef.current);

    const trimmed = provincia.trim();
    if (trimmed.length < 3) {
      setMunicipalitiesList([]);
      return;
    }

    muniTimerRef.current = setTimeout(() => {
      cadastreService
        .getMunicipios(trimmed.toUpperCase(), selectedRegion)
        .then((list) => setMunicipalitiesList(list || []))
        .catch(() => {});
    }, 300);

    return () => {
      if (muniTimerRef.current) clearTimeout(muniTimerRef.current);
    };
  }, [provincia, selectedRegion]);

  const handleProvinciaChange = (text) => {
    setProvincia(text);
    if (text.trim().length > 0) {
      const filtered = provincesList.filter((p) =>
        p.name.toLowerCase().includes(text.toLowerCase())
      );
      setFilteredProvinces(filtered);
      setShowProvList(filtered.length > 0);
    } else {
      setShowProvList(false);
    }
  };

  const selectProvinceItem = (provItem) => {
    setProvincia(provItem.name);
    setShowProvList(false);
  };

  const handleMunicipioChange = (text) => {
    setMunicipio(text);
    if (text.trim().length > 0 && municipalitiesList.length > 0) {
      const filtered = municipalitiesList.filter((m) =>
        m.name.toLowerCase().includes(text.toLowerCase())
      );
      setFilteredMunicipalities(filtered);
      setShowMuniList(filtered.length > 0);
    } else {
      setShowMuniList(false);
    }
  };

  const selectMunicipalityItem = (muniItem) => {
    setMunicipio(muniItem.name);
    setShowMuniList(false);
  };

  const handleSearch = async () => {
    if (!provincia.trim() || !municipio.trim() || !poligono.trim() || !parcela.trim()) {
      Alert.alert(
        'Campos incompletos',
        'Por favor rellena Provincia, Municipio, Polígono y Parcela.'
      );
      return;
    }

    setLoading(true);
    setShowProvList(false);
    setShowMuniList(false);

    try {
      const result = await cadastreService.fetchParcelByRustic(
        provincia.trim().toUpperCase(),
        municipio.trim().toUpperCase(),
        poligono.trim(),
        parcela.trim(),
        selectedRegion
      );

      if (result && result.found) {
        onClose();
        onSelectParcel({
          lat: result.lat,
          lon: result.lon,
          ref: result.ref,
          address: result.address,
        });
      } else {
        Alert.alert(
          'Finca no encontrada',
          `No se encontró ninguna parcela rústica con Polígono ${poligono} y Parcela ${parcela} en ${municipio} (${provincia}). Comprueba que los datos coincidan exactamente con la sede catastral.`
        );
      }
    } catch (e) {
      Alert.alert('Error', 'Fallo al consultar la sede catastral: ' + (e.message || e.toString()));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent={true} animationType="fade" onRequestClose={onClose}>
      <View style={[styles.modalBackdrop, { backgroundColor: colors.backdrop }]}>
        <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.primary }]}>🌾 Búsqueda Rústica</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={[styles.closeBtnText, { color: colors.textMuted }]}>✕</Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Localiza fincas rústicas mediante sus datos oficiales de polígono y parcela.
          </Text>

          <ScrollView style={styles.formScroll} keyboardShouldPersistTaps="handled">
            <Text style={[styles.fieldLabel, { color: colors.text }]}>Provincia</Text>
            <TextInput
              style={[
                styles.input,
                {
                  borderColor: colors.borderStrong,
                  backgroundColor: colors.inputBg,
                  color: colors.text,
                },
              ]}
              placeholder="Ej: SORIA, MADRID, TOLEDO..."
              placeholderTextColor={colors.textMuted}
              value={provincia}
              onChangeText={handleProvinciaChange}
              autoCapitalize="characters"
            />

            {showProvList && (
              <View
                style={[
                  styles.dropdownList,
                  { backgroundColor: colors.surface, borderColor: colors.primary },
                ]}
              >
                {filteredProvinces.slice(0, 6).map((p, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={[styles.dropdownItem, { borderBottomColor: colors.border }]}
                    onPress={() => selectProvinceItem(p)}
                  >
                    <Text style={[styles.dropdownItemText, { color: colors.text }]}>{p.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <Text style={[styles.fieldLabel, { color: colors.text }]}>Municipio</Text>
            <TextInput
              style={[
                styles.input,
                {
                  borderColor: colors.borderStrong,
                  backgroundColor: colors.inputBg,
                  color: colors.text,
                },
              ]}
              placeholder="Ej: CIDONES, COLMENAR VIEJO..."
              placeholderTextColor={colors.textMuted}
              value={municipio}
              onChangeText={handleMunicipioChange}
              autoCapitalize="characters"
            />

            {showMuniList && (
              <View
                style={[
                  styles.dropdownList,
                  { backgroundColor: colors.surface, borderColor: colors.primary },
                ]}
              >
                {filteredMunicipalities.slice(0, 6).map((m, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={[styles.dropdownItem, { borderBottomColor: colors.border }]}
                    onPress={() => selectMunicipalityItem(m)}
                  >
                    <Text style={[styles.dropdownItemText, { color: colors.text }]}>{m.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <View style={styles.rowTwoCols}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.fieldLabel, { color: colors.text }]}>Polígono</Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      borderColor: colors.borderStrong,
                      backgroundColor: colors.inputBg,
                      color: colors.text,
                    },
                  ]}
                  placeholder="Ej: 23"
                  placeholderTextColor={colors.textMuted}
                  value={poligono}
                  onChangeText={setPoligono}
                  keyboardType="numeric"
                />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={[styles.fieldLabel, { color: colors.text }]}>Parcela</Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      borderColor: colors.borderStrong,
                      backgroundColor: colors.inputBg,
                      color: colors.text,
                    },
                  ]}
                  placeholder="Ej: 5051"
                  placeholderTextColor={colors.textMuted}
                  value={parcela}
                  onChangeText={setParcela}
                  keyboardType="numeric"
                />
              </View>
            </View>
          </ScrollView>

          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.btnCancel, { backgroundColor: colors.surfaceAlt }]}
              onPress={onClose}
              disabled={loading}
            >
              <Text style={[styles.btnCancelText, { color: colors.textSecondary }]}>Cancelar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.btnSearch, { backgroundColor: colors.primary }]}
              onPress={handleSearch}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color={colors.primaryText} />
              ) : (
                <Text style={[styles.btnSearchText, { color: colors.primaryText }]}>
                  Buscar Finca
                </Text>
              )}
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
    maxWidth: 420,
    padding: 20,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  title: {
    fontSize: 17,
    fontWeight: 'bold',
  },
  closeBtn: {
    padding: 4,
  },
  closeBtnText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  subtitle: {
    fontSize: 12,
    marginBottom: 16,
    lineHeight: 16,
  },
  formScroll: {
    maxHeight: 360,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
    marginTop: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
  },
  rowTwoCols: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  dropdownList: {
    borderWidth: 1,
    borderRadius: 6,
    marginTop: 2,
    maxHeight: 160,
    elevation: 4,
  },
  dropdownItem: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
  },
  dropdownItemText: {
    fontSize: 13,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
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
  btnSearch: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  btnSearchText: {
    fontWeight: 'bold',
    fontSize: 13,
  },
});

export default RusticSearchModal;
