import React, { useMemo } from 'react';
import { StyleSheet, View, Text, ScrollView } from 'react-native';
import { useAppTheme } from '../../utils/theme';
import { getFavorites } from '../../services/storage/favoritesStorage';
import { getSavedMeasurements } from '../../services/storage/measurementsStorage';
import { calculateDistanceMeters } from '../../utils/coordinates';
import { formatArea } from '../../utils/formatters';
import { Badge, Card, EmptyState, Icon, ModalSheet } from '../../design';
import { RADIUS, SPACING, TYPOGRAPHY } from '../../design/tokens';

/**
 * Comparador de dos parcelas favoritas.
 *
 * Solo compara datos que la app ya tiene en local (ficha de catastro +
 * mediciones propias). No hace llamadas nuevas ni inventa campos que el
 * Catastro no devuelve.
 */

/** Extrae el número de m² de una cadena tipo "14250 m²" o "95 m²". */
function parseArea(value) {
  if (typeof value === 'number') return value;
  const match = String(value || '')
    .replace(/\./g, '')
    .match(/([\d]+(?:[.,]\d+)?)/);
  if (!match) return null;
  return Number(match[1].replace(',', '.'));
}

function formatDistanceMeters(meters) {
  if (!Number.isFinite(meters)) return '';
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  return `${Math.round(meters)} m`;
}

const CompareParcelsModal = ({ visible, onClose, favorites = [], selectedIds = [] }) => {
  const { colors } = useAppTheme();

  const pair = useMemo(() => {
    const ids = selectedIds.slice(0, 2);
    return ids.map((id) => favorites.find((f) => f.id === id)).filter(Boolean);
  }, [favorites, selectedIds]);

  const rows = useMemo(() => {
    if (pair.length < 2) return [];
    const [a, b] = pair;

    const areaA = parseArea(a.superficie);
    const areaB = parseArea(b.superficie);

    let dist = null;
    if (a.lat && a.lon && b.lat && b.lon) {
      dist = calculateDistanceMeters(Number(a.lat), Number(a.lon), Number(b.lat), Number(b.lon));
    }

    return [
      { label: 'Referencia', key: 'ref', a: a.ref20 || a.refCat, b: b.ref20 || b.refCat },
      { label: 'Dirección', key: 'addr', a: a.address, b: b.address },
      { label: 'Superficie', key: 'sup', a: a.superficie || '—', b: b.superficie || '—' },
      { label: 'Uso', key: 'uso', a: a.uso || '—', b: b.uso || '—' },
      {
        label: 'Tipo',
        key: 'kind',
        a: a.isRustic ? 'Rústica' : 'Urbana',
        b: b.isRustic ? 'Rústica' : 'Urbana',
      },
      {
        label: 'Diferencia de superficie',
        key: 'diff',
        a: null,
        b: areaA && areaB ? formatArea(Math.abs(areaA - areaB)) : '—',
      },
      {
        label: 'Distancia entre centros',
        key: 'dist',
        a: null,
        b: dist !== null ? formatDistanceMeters(dist) : '—',
      },
    ];
  }, [pair]);

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title="Comparar parcelas"
      subtitle={
        pair.length === 2 ? pair.map((p) => p.customName).join('  ·  ') : 'Elige dos favoritos'
      }
      icon="compare"
      heightRatio={0.8}
      testID="compare-parcels-modal"
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        {pair.length < 2 ? (
          <EmptyState
            icon="compare"
            title="Selecciona dos fincas"
            description="Marca dos parcelas en tu lista de favoritos para comparar superficie, uso y distancia entre ellas."
          />
        ) : (
          <>
            <View style={styles.headerRow}>
              {pair.map((p) => (
                <Card key={p.id} style={styles.headerCard}>
                  <Icon name="favorite" size={16} color={colors.warning} />
                  <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.text }]} numberOfLines={2}>
                    {p.customName}
                  </Text>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]} numberOfLines={2}>
                    {p.address}
                  </Text>
                </Card>
              ))}
            </View>

            {rows.map((row) => (
              <View
                key={row.key}
                style={[
                  styles.row,
                  { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
                ]}
              >
                <Text style={[TYPOGRAPHY.label, { color: colors.textMuted }]}>
                  {row.label.toUpperCase()}
                </Text>
                {row.a !== null || row.b !== null ? (
                  <View style={styles.valuesRow}>
                    <Text
                      style={[TYPOGRAPHY.body, styles.cell, { color: colors.text }]}
                      numberOfLines={3}
                    >
                      {row.a ?? ''}
                    </Text>
                    {row.b !== null && (
                      <Text
                        style={[TYPOGRAPHY.body, styles.cell, { color: colors.text }]}
                        numberOfLines={3}
                      >
                        {row.b}
                      </Text>
                    )}
                  </View>
                ) : (
                  <View style={styles.valuesRow}>
                    <Text style={[TYPOGRAPHY.body, styles.cell, { color: colors.text }]}>
                      {row.b ?? ''}
                    </Text>
                  </View>
                )}
              </View>
            ))}

            <View style={styles.note}>
              <Icon name="info" size={16} color={colors.textMuted} />
              <Text style={[TYPOGRAPHY.caption, styles.noteText, { color: colors.textMuted }]}>
                Los datos de superficie y uso provienen de la consulta al Catastro. La distancia se
                calcula entre las coordenadas de cada parcela.
              </Text>
            </View>
          </>
        )}
      </ScrollView>
    </ModalSheet>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: SPACING.lg, gap: SPACING.sm, paddingBottom: SPACING.xxl },
  headerRow: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.sm },
  headerCard: { flex: 1, gap: SPACING.xs },
  row: {
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACING.md,
    gap: SPACING.xs,
  },
  valuesRow: { flexDirection: 'row', gap: SPACING.md },
  cell: { flex: 1 },
  note: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.sm, alignItems: 'flex-start' },
  noteText: { flex: 1 },
});

export default CompareParcelsModal;
