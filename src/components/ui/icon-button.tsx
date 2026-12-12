import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS, MOTION, SIZES } from '@/theme';
import { AppText } from './app-text';
import { PressableScale } from './pressable-scale';

type IconButtonProps = {
  icon: ReactNode;
  label: string;
  onPress: () => void;
  tone?: 'glass' | 'solid' | 'dark';
  badge?: number;
};

export const IconButton = ({ icon, label, onPress, tone = 'glass', badge = 0 }: IconButtonProps): ReactElement => (
  <PressableScale
    pressScale={MOTION.press.scale.icon}
    accessibilityRole="button"
    accessibilityLabel={label}
    onPress={onPress}
    hitSlop={6}
    style={({ pressed }) => [
      styles.base,
      tone === 'glass' && styles.glass,
      tone === 'solid' && styles.solid,
      tone === 'dark' && styles.dark,
      pressed && styles.pressed,
    ]}
  >
    {icon}
    {badge > 0 ? (
      <View style={styles.badge}>
        <AppText variant="overline" color={COLORS.text.inverse}>
          {badge > 9 ? '9+' : String(badge)}
        </AppText>
      </View>
    ) : null}
  </PressableScale>
);

const styles = StyleSheet.create({
  base: {
    width: 44,
    height: 44,
    borderRadius: SIZES.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glass: {
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderWidth: 1,
    borderColor: COLORS.border.glass,
  },
  solid: {
    backgroundColor: COLORS.bg.surface,
  },
  dark: {
    backgroundColor: COLORS.action.negative,
  },
  pressed: {
    opacity: 0.75,
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: COLORS.action.activeAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
