import React, { useCallback, useEffect, useRef } from 'react';
import {
  Animated,
  BackHandler,
  Dimensions,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../utils/theme';
import { MOTION, RADIUS, SPACING, TYPOGRAPHY } from '../tokens';
import Icon from './Icon';

/**
 * Hoja inferior unificada de GeoCatastro.
 *
 * - Una sola animación y un solo gesto para los 8 modales de tarjeta.
 * - Arrastrar hacia abajo cierra (con umbral), botón atrás en Android cierra.
 * - `heightRatio` permite hojas parciales; `fullScreen` para contenido largo.
 * - No usa Reanimated: `Animated` nativo basta y evita problemas de test.
 *
 * Se mantiene deliberadamente simple para no introducir regresiones en
 * gestos que hoy funcionan (ficha de parcela, capas, favoritos…).
 */

const { height: SCREEN_H } = Dimensions.get('window');

export default function ModalSheet({
  visible,
  onClose,
  title,
  subtitle,
  icon,
  children,
  heightRatio,
  fullScreen = false,
  showHandle = true,
  contentStyle,
  footer,
  testID,
}) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const translateY = useRef(new Animated.Value(SCREEN_H)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const dragY = useRef(0);

  const sheetHeight = fullScreen
    ? SCREEN_H - insets.top - 8
    : Math.round(SCREEN_H * (heightRatio || 0.62));

  const animateIn = useCallback(() => {
    translateY.setValue(sheetHeight);
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 0,
        duration: MOTION.normal,
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: MOTION.normal,
        useNativeDriver: true,
      }),
    ]).start();
  }, [backdropOpacity, sheetHeight, translateY]);

  const animateOut = useCallback(
    (cb) => {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: sheetHeight,
          duration: MOTION.fast,
          useNativeDriver: true,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: MOTION.fast,
          useNativeDriver: true,
        }),
      ]).start(cb);
    },
    [backdropOpacity, sheetHeight, translateY]
  );

  useEffect(() => {
    if (visible) {
      dragY.current = 0;
      animateIn();
    }
  }, [visible, animateIn]);

  // Botón atrás de Android
  useEffect(() => {
    if (!visible) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose?.();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  const requestClose = useCallback(() => {
    animateOut(() => onClose?.());
  }, [animateOut, onClose]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6 && g.dy > 0,
      onPanResponderMove: (_, g) => {
        if (g.dy < 0) return;
        dragY.current = g.dy;
        translateY.setValue(g.dy);
        backdropOpacity.setValue(Math.max(0.25, 1 - g.dy / (sheetHeight * 0.9)));
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > sheetHeight * 0.22 || g.vy > 0.7) {
          requestClose();
        } else {
          Animated.spring(translateY, {
            toValue: 0,
            useNativeDriver: true,
            damping: 20,
            stiffness: 220,
          }).start();
          Animated.timing(backdropOpacity, {
            toValue: 1,
            duration: 140,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  if (!visible) return null;

  return (
    <Modal
      visible
      transparent
      animationType="none"
      onRequestClose={requestClose}
      statusBarTranslucent
    >
      <View style={styles.root} testID={testID}>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: backdropOpacity }]}>
          <Pressable
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.backdrop }]}
            onPress={requestClose}
            accessibilityLabel="Cerrar"
            accessibilityRole="button"
          />
        </Animated.View>

        <Animated.View
          style={[
            styles.sheet,
            {
              height: sheetHeight,
              backgroundColor: colors.surface,
              borderColor: colors.border,
              paddingBottom: Math.max(insets.bottom, SPACING.sm),
              transform: [{ translateY }],
            },
          ]}
        >
          {showHandle && (
            <View {...panResponder.panHandlers} style={styles.handleZone}>
              <View style={[styles.handle, { backgroundColor: colors.handle }]} />
            </View>
          )}

          {(!!title || !!icon) && (
            <View style={styles.header}>
              {!!icon && <Icon name={icon} size={22} color={colors.primary} />}
              <View style={styles.headerText}>
                {!!title && (
                  <Text numberOfLines={1} style={[TYPOGRAPHY.title, { color: colors.text }]}>
                    {title}
                  </Text>
                )}
                {!!subtitle && (
                  <Text numberOfLines={2} style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                    {subtitle}
                  </Text>
                )}
              </View>
              <Pressable
                onPress={requestClose}
                hitSlop={10}
                style={[
                  styles.closeBtn,
                  { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
                ]}
                accessibilityLabel="Cerrar"
                accessibilityRole="button"
              >
                <Icon name="close" size={18} color={colors.textSecondary} />
              </Pressable>
            </View>
          )}

          <View style={[styles.content, contentStyle]}>{children}</View>

          {!!footer && (
            <View style={[styles.footer, { borderTopColor: colors.border }]}>{footer}</View>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    borderTopWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  handleZone: { paddingTop: SPACING.sm, paddingBottom: SPACING.xs, alignItems: 'center' },
  handle: { width: 44, height: 5, borderRadius: RADIUS.pill },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
  },
  headerText: { flex: 1, gap: 2 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  content: { flex: 1 },
  footer: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
