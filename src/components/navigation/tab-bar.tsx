import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { CircleUserRound, LibraryBig, ListMusic, type LucideIcon, ScanLine, UsersRound } from 'lucide-react-native';
import { type ComponentRef, forwardRef, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui/app-text';
import { GlassSurface } from '@/components/ui/glass-surface';
import { PressableScale } from '@/components/ui/pressable-scale';
import { COLORS, GRADIENTS, MOTION, PALETTE, SIZES, SPACING } from '@/theme';

export type TabName = 'library' | 'playlists' | 'groups' | 'profile';

export const TABS: { name: TabName; href: `/${TabName}`; label: string; icon: LucideIcon }[] = [
  { name: 'library', href: '/library', label: 'Library', icon: LibraryBig },
  { name: 'playlists', href: '/playlists', label: 'Playlists', icon: ListMusic },
  { name: 'groups', href: '/groups', label: 'Groups', icon: UsersRound },
  { name: 'profile', href: '/profile', label: 'Profile', icon: CircleUserRound },
];

type TabButtonProps = TabTriggerSlotProps & { label: string; icon: LucideIcon };

const TabButton = forwardRef<ComponentRef<typeof Pressable>, TabButtonProps>(function TabButton(
  { label, icon: Icon, isFocused, style: _triggerStyle, ...rest },
  ref,
): ReactElement {
  // TabTrigger hands its own row layout down through asChild; the bar's layout is ours.
  return (
    <PressableScale pressScale={MOTION.press.scale.icon} ref={ref} accessibilityRole="tab" accessibilityState={{ selected: isFocused }} accessibilityLabel={label} {...rest} style={styles.tab}>
      <View style={[styles.iconWrap, isFocused && styles.iconWrapActive]}>
        <Icon size={22} color={isFocused ? PALETTE.white : COLORS.text.secondary} strokeWidth={isFocused ? 2.4 : 2} />
      </View>
      <AppText variant="caption" color={isFocused ? COLORS.text.primary : COLORS.text.muted} style={styles.label}>
        {label}
      </AppText>
    </PressableScale>
  );
});

/** Floating glass bar. The middle button opens the join sheet: type a code or scan a QR. */
export const TabBar = (): ReactElement => {
  const insets = useSafeAreaInsets();
  const [first, second, third, fourth] = TABS;

  const trigger = (tab: (typeof TABS)[number]): ReactElement => (
    <TabTrigger key={tab.name} name={tab.name} asChild>
      <TabButton label={tab.label} icon={tab.icon} />
    </TabTrigger>
  );

  return (
    <View pointerEvents="box-none" style={[styles.dock, { paddingBottom: Math.max(insets.bottom, SPACING.md) }]}>
      <View style={styles.bar}>
        {/* The glass clips what it holds, so it sits behind the row and the raised scan button can stick out. */}
        <GlassSurface strong style={styles.glass} />
        {trigger(first)}
        {trigger(second)}
        <PressableScale pressScale={MOTION.press.scale.icon} accessibilityRole="button" accessibilityLabel="Join with a code or QR" onPress={() => router.push('/sheets/join')} style={styles.joinHit}>
          <LinearGradient colors={GRADIENTS.sunrise} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.join}>
            <ScanLine size={24} color={PALETTE.white} strokeWidth={2.4} />
          </LinearGradient>
        </PressableScale>
        {trigger(third)}
        {trigger(fourth)}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingHorizontal: SPACING.lg },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    maxWidth: 520,
    height: SIZES.tabBarHeight,
    paddingHorizontal: SPACING.sm,
  },
  glass: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: SIZES.radius.pill },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  iconWrap: { width: 44, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  iconWrapActive: { backgroundColor: COLORS.action.negative },
  label: { fontSize: 11, lineHeight: 13 },
  joinHit: { marginHorizontal: SPACING.xs, marginTop: -22 },
  join: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: PALETTE.white,
  },
});
