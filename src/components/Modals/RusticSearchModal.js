import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, View, Text, TextInput, ScrollView } from 'react-native';
import { cadastreService } from '../../services/cadastre/CadastreService';
import { useAppTheme } from '../../utils/theme';
import { Button, ListRow, ModalSheet, useToast } from '../../design';
import { RADIUS, SPACING, TYPOGRAPHY } from '../../design/tokens';

/**
 * Búsqueda rústica por provincia + municipio + polígono + parcela.
 * Migrada a ModalSheet con validación por toast y errores no bloqueantes.
 */
const RusticSearchModal = ({ visible, onClose, onSelectParcel, selectedRegion = 'ES' }) => {
  const { colors } = useAppTheme();
  const toast = useToast();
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

  // Debounce al escribir provincia
  useEffect(() => {
    if (muniTimerRef.current) clearTimeout(muniTimerRef.current);

    const trimmed = provincia.trim();
    if (trimmed.length < 3) {
      setMunicipalitiesList([]);
      return undefined;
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
      toast.show('Rellena provincia, municipio, polígono y parcela.', 'warning', {
        title: 'Faltan datos',
      });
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
        toast.show(
          `No hay ninguna parcela con polígono ${poligono} y parcela ${parcela} en ${municipio}. Comprueba que coincide con la sede catastral.`,
          'warning',
          { title: 'Finca no encontrada' }
        );
      }
    } catch (e) {
      toast.show(`Fallo al consultar la sede catastral: ${e.message || e.toString()}`, 'error', {
        title: 'Error',
      });
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = [
    styles.input,
    { borderColor: colors.borderStrong, backgroundColor: colors.inputBg, color: colors.text },
  ];

  const renderDropdown = (items, onSelect) => (
    <View
      style={[styles.dropdown, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      {items.slice(0, 5).map((item, idx) => (
        <ListRow
          key={`${item.name}-${idx}`}
          title={item.name}
          onPress={() => onSelect(item)}
          icon="pin"
        />
      ))}
    </View>
  );

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title="Búsqueda rústica"
      subtitle="Provincia, municipio, polígono y parcela"
      icon="parcelRustic"
      heightRatio={0.86}
      footer={
        <View style={styles.footer}>
          <Button
            title="Cancelar"
            variant="secondary"
            onPress={onClose}
            disabled={loading}
            style={styles.flex}
          />
          <Button
            title="Buscar finca"
            icon="search"
            onPress={handleSearch}
            loading={loading}
            style={styles.flex2}
          />
        </View>
      }
      testID="rustic-search-modal"
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={[TYPOGRAPHY.label, styles.label, { color: colors.textMuted }]}>PROVINCIA</Text>
        <TextInput
          style={inputStyle}
          placeholder="Soria, Madrid, Toledo…"
          placeholderTextColor={colors.textMuted}
          value={provincia}
          onChangeText={handleProvinciaChange}
          autoCapitalize="characters"
          autoCorrect={false}
          accessibilityLabel="Provincia"
        />
        {showProvList && renderDropdown(filteredProvinces, selectProvinceItem)}

        <Text style={[TYPOGRAPHY.label, styles.label, { color: colors.textMuted }]}>MUNICIPIO</Text>
        <TextInput
          style={inputStyle}
          placeholder="Cidones, Colmenar Viejo…"
          placeholderTextColor={colors.textMuted}
          value={municipio}
          onChangeText={handleMunicipioChange}
          autoCapitalize="characters"
          autoCorrect={false}
          accessibilityLabel="Municipio"
        />
        {showMuniList && renderDropdown(filteredMunicipalities, selectMunicipalityItem)}

        <View style={styles.twoCols}>
          <View style={styles.flex}>
            <Text style={[TYPOGRAPHY.label, styles.label, { color: colors.textMuted }]}>
              POLÍGONO
            </Text>
            <TextInput
              style={inputStyle}
              placeholder="23"
              placeholderTextColor={colors.textMuted}
              value={poligono}
              onChangeText={setPoligono}
              keyboardType="numeric"
              accessibilityLabel="Polígono"
            />
          </View>
          <View style={styles.flex}>
            <Text style={[TYPOGRAPHY.label, styles.label, { color: colors.textMuted }]}>
              PARCELA
            </Text>
            <TextInput
              style={inputStyle}
              placeholder="5051"
              placeholderTextColor={colors.textMuted}
              value={parcela}
              onChangeText={setParcela}
              keyboardType="numeric"
              accessibilityLabel="Parcela"
            />
          </View>
        </View>
      </ScrollView>
    </ModalSheet>
  );
};

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: SPACING.lg, paddingBottom: SPACING.lg },
  label: { marginTop: SPACING.md, marginBottom: SPACING.xs },
  input: {
    minHeight: 46,
    borderRadius: RADIUS.sm,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    fontSize: 15,
  },
  dropdown: {
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: SPACING.xs,
    overflow: 'hidden',
  },
  twoCols: { flexDirection: 'row', gap: SPACING.md },
  flex: { flex: 1 },
  footer: { flexDirection: 'row', gap: SPACING.sm, paddingBottom: SPACING.md },
  flex2: { flex: 1.5 },
});

export default RusticSearchModal;
