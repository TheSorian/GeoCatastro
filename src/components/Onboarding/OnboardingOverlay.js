import React, { useEffect, useState } from 'react';
import { StyleSheet, View, Text, ScrollView, Dimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../utils/theme';
import { Button, Icon } from '../../design';
import { RADIUS, SPACING, TYPOGRAPHY } from '../../design/tokens';

/**
 * Onboarding de tres tarjetas (fase 3.6).
 *
 * - Se muestra una sola vez; el flag vive en AsyncStorage.
 * - No bloquea el mapa: se puede saltar en cualquier momento.
 * - No usa Modal: se monta encima del mapa como capa opaca.
 */

const ONBOARDING_KEY = '@catastro_onboarding_v1';

const SLIDES = [
  {
    icon: 'search',
    title: 'Busca cualquier finca',
    body: 'Por referencia catastral, dirección o provincia + polígono + parcela. También puedes tocar el mapa.',
  },
  {
    icon: 'measure',
    title: 'Mide y guarda',
    body: 'Calcula distancias y superficies sobre el terreno, guarda cada medición con nombre y notas propias.',
  },
  {
    icon: 'document',
    title: 'Dosier y ficha oficial',
    body: 'Genera un dosier en PDF con tus notas, fotos y mediciones, junto a la ficha oficial si está disponible.',
  },
];

export default function OnboardingOverlay() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(false);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(ONBOARDING_KEY)
      .then((value) => {
        if (mounted && !value) setVisible(true);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const finish = async () => {
    setVisible(false);
    try {
      await AsyncStorage.setItem(ONBOARDING_KEY, 'done');
    } catch (e) {
      // si falla, se volverá a mostrar; no es crítico
    }
  };

  if (!visible) return null;

  const slide = SLIDES[index];
  const isLast = index === SLIDES.length - 1;
  const { width } = Dimensions.get('window');

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: colors.background, paddingTop: insets.top + SPACING.xl },
      ]}
      testID="onboarding-overlay"
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <View
          style={[
            styles.hero,
            {
              backgroundColor: colors.primaryBg,
              borderColor: colors.primaryBorder,
              width: Math.min(width - 96, 240),
            },
          ]}
        >
          <Icon name={slide.icon} size={56} color={colors.primary} />
        </View>

        <Text style={[TYPOGRAPHY.title, styles.title, { color: colors.text }]}>{slide.title}</Text>
        <Text style={[TYPOGRAPHY.body, styles.body, { color: colors.textSecondary }]}>
          {slide.body}
        </Text>

        <View style={styles.dots}>
          {SLIDES.map((s, i) => (
            <View
              key={s.title}
              style={[
                styles.dot,
                {
                  backgroundColor: i === index ? colors.primary : colors.borderStrong,
                  width: i === index ? 20 : 7,
                },
              ]}
            />
          ))}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + SPACING.lg }]}>
        <Button
          title={isLast ? 'Empezar' : 'Siguiente'}
          icon={isLast ? 'check' : 'chevronRight'}
          onPress={() => (isLast ? finish() : setIndex(index + 1))}
          fullWidth
        />
        {!isLast && <Button title="Saltar" variant="ghost" onPress={finish} fullWidth />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, zIndex: 1000 },
  scroll: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl },
  hero: {
    height: 180,
    borderRadius: RADIUS.xl,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xl,
  },
  title: { textAlign: 'center', marginBottom: SPACING.sm },
  body: { textAlign: 'center', maxWidth: 340 },
  dots: { flexDirection: 'row', gap: SPACING.xs, marginTop: SPACING.xl },
  dot: { height: 7, borderRadius: 4 },
  footer: { paddingHorizontal: SPACING.xl, gap: SPACING.xs },
});
