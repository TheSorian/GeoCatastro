import React, { useEffect, useState } from 'react';
import { StyleSheet, View, Text, ScrollView } from 'react-native';
import { useAppTheme } from '../../utils/theme';
import {
  clearVisitedParcels,
  getVisitedParcels,
  removeVisitedParcel,
} from '../../services/storage/visitedParcelsStorage';
import { formatDate } from '../../utils/formatters';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  IconButton,
  ListRow,
  ModalSheet,
} from '../../design';
import { SPACING, TYPOGRAPHY } from '../../design/tokens';

/**
 * Historial de parcelas visitadas: la tercera pata de «Recientes»,
 * junto a las búsquedas de texto y los favoritos.
 */
const RecentParcelsModal = ({ visible, onClose, onSelectParcel, favoritesList = [] }) => {
  const { colors } = useAppTheme();
  const [visited, setVisited] = useState([]);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (visible) load();
  }, [visible]);

  const load = async () => {
    setVisited(await getVisitedParcels());
  };

  const favoriteRefs = new Set(
    (favoritesList || []).map((f) => String(f.ref20 || f.refCat || '').trim())
  );

  return (
    <>
      <ModalSheet
        visible={visible}
        onClose={onClose}
        title="Parcelas recientes"
        subtitle={
          visited.length ? `${visited.length} parcela(s) abierta(s)` : 'Aún no has abierto ninguna'
        }
        icon="history"
        heightRatio={0.8}
        testID="recent-parcels-modal"
      >
        <ScrollView contentContainerStyle={styles.list}>
          {visited.length === 0 ? (
            <EmptyState
              icon="history"
              title="Sin historial todavía"
              description="Las parcelas que abras se guardarán aquí para volver a ellas con un toque."
            />
          ) : (
            visited.map((item) => {
              const isFav = favoriteRefs.has(String(item.ref20 || item.refCat || '').trim());
              return (
                <View key={item.id} style={[styles.row, { borderBottomColor: colors.border }]}>
                  <ListRow
                    icon={item.isRustic ? 'parcelRustic' : 'parcel'}
                    title={item.address}
                    subtitle={`${item.ref20 || item.refCat} · ${formatDate(item.visitedAt)}`}
                    onPress={() => {
                      onClose();
                      onSelectParcel?.(item);
                    }}
                    style={styles.rowInner}
                    right={
                      <>
                        {isFav && <Badge icon="favorite" label="Favorito" tone="warning" />}
                        <IconButton
                          icon="close"
                          size={32}
                          iconSize={15}
                          variant="plain"
                          onPress={async () => {
                            const next = await removeVisitedParcel(item.id);
                            setVisited(next);
                          }}
                          accessibilityLabel={`Quitar ${item.address} del historial`}
                        />
                      </>
                    }
                  />
                </View>
              );
            })
          )}
        </ScrollView>

        {visited.length > 0 && (
          <View style={[styles.footer, { borderTopColor: colors.border }]}>
            <Button
              title="Borrar historial"
              icon="delete"
              variant="secondary"
              onPress={() => setConfirmClear(true)}
              fullWidth
            />
          </View>
        )}
      </ModalSheet>

      <ConfirmDialog
        visible={confirmClear}
        title="Borrar historial"
        message="Se eliminarán las parcelas abiertas recientemente. Tus favoritos no se tocarán."
        confirmLabel="Borrar"
        icon="delete"
        onCancel={() => setConfirmClear(false)}
        onConfirm={async () => {
          setConfirmClear(false);
          await clearVisitedParcels();
          setVisited([]);
        }}
      />
    </>
  );
};

const styles = StyleSheet.create({
  list: { paddingBottom: SPACING.xl },
  row: { borderBottomWidth: StyleSheet.hairlineWidth },
  rowInner: { paddingHorizontal: SPACING.lg },
  footer: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});

export default RecentParcelsModal;
