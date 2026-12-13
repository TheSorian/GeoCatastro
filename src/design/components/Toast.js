import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Animated, StyleSheet, Text, View, Pressable, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useAppTheme } from '../../utils/theme';
import { ELEVATION, RADIUS, SPACING, TYPOGRAPHY } from '../tokens';
import Icon from './Icon';
import { registerNotifier } from '../notify';

/**
 * Toast no bloqueante con variantes info / success / warning / error.
 * Sustituye a los `Alert.alert` informativos: no interrumpe al usuario
 * y desaparece solo.
 */

const ToastContext = createContext({ show: () => {}, hide: () => {} });

export const useToast = () => useContext(ToastContext);

const VARIANTS = {
  info: { icon: 'info', haptic: Haptics.NotificationFeedbackType.Success },
  success: { icon: 'success', haptic: Haptics.NotificationFeedbackType.Success },
  warning: { icon: 'warning', haptic: Haptics.NotificationFeedbackType.Warning },
  error: { icon: 'error', haptic: Haptics.NotificationFeedbackType.Error },
};

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-12)).current;
  const timerRef = useRef(null);

  const hide = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    Animated.parallel([
      Animated.timing(opacity, { toValue: 0, duration: 160, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: -8, duration: 160, useNativeDriver: true }),
    ]).start(() => setToast(null));
  }, [opacity, translateY]);

  const show = useCallback(
    (message, variant = 'info', options = {}) => {
      if (!message) return;
      if (timerRef.current) clearTimeout(timerRef.current);
      setToast({ message, variant, title: options.title });
      opacity.setValue(0);
      translateY.setValue(-12);
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start();

      const feedback = VARIANTS[variant]?.haptic || VARIANTS.info.haptic;
      Haptics.notificationAsync(feedback).catch(() => {});

      const duration = options.duration ?? (variant === 'error' ? 4200 : 2800);
      timerRef.current = setTimeout(hide, duration);
    },
    [hide, opacity, translateY]
  );

  useEffect(() => () => timerRef.current && clearTimeout(timerRef.current), []);

  // Puente para servicios y utilidades sin acceso a hooks (notify()).
  useEffect(() => registerNotifier(show), [show]);

  const value = useMemo(() => ({ show, hide }), [show, hide]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {!!toast && (
        <ToastView toast={toast} opacity={opacity} translateY={translateY} onClose={hide} />
      )}
    </ToastContext.Provider>
  );
}

/**
 * Toast "suelto" para previews y tests. En la app real se usa
 * `useToast()` dentro de `ToastProvider`.
 */
export default function Toast({ visible, message, title, type = 'info', onClose }) {
  const opacity = useRef(new Animated.Value(1)).current;
  const translateY = useRef(new Animated.Value(0)).current;
  if (!visible) return null;
  return (
    <ToastView
      toast={{ message, title, variant: type }}
      opacity={opacity}
      translateY={translateY}
      onClose={onClose || (() => {})}
    />
  );
}

function ToastView({ toast, opacity, translateY, onClose }) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const variant = toast.variant || 'info';
  const tone = getTone(variant, colors);

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.host, { top: insets.top + SPACING.sm, opacity, transform: [{ translateY }] }]}
    >
      <View
        style={[
          styles.card,
          ELEVATION.lg,
          { backgroundColor: colors.surface, borderColor: tone.border },
        ]}
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
      >
        <Icon name={tone.icon} size={20} color={tone.accent} />
        <View style={styles.body}>
          {!!toast.title && (
            <Text style={[TYPOGRAPHY.label, { color: colors.textMuted }]}>{toast.title}</Text>
          )}
          <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.text }]}>{toast.message}</Text>
        </View>
        <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Cerrar aviso">
          <Icon name="close" size={16} color={colors.textMuted} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

function getTone(variant, colors) {
  switch (variant) {
    case 'success':
      return { accent: colors.success, border: colors.successBorder, icon: 'success' };
    case 'warning':
      return { accent: colors.warning, border: colors.warningBorder, icon: 'warning' };
    case 'error':
      return { accent: colors.danger, border: colors.dangerBorder, icon: 'error' };
    default:
      return { accent: colors.primary, border: colors.primaryBorder, icon: 'info' };
  }
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: SPACING.md,
    right: SPACING.md,
    zIndex: 900,
    alignItems: 'center',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    width: '100%',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    ...Platform.select({ web: { maxWidth: 560 } }),
  },
  body: { flex: 1, gap: 1 },
});
