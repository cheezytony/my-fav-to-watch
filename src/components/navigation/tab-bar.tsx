import { LinearGradient } from 'expo-linear-gradient';
import { TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { CalendarDays, CircleUserRound, LibraryBig, ListMusic, type LucideIcon, UsersRound } from 'lucide-react-native';
import { type ComponentRef, forwardRef, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui/app-text';
import { GlassSurface } from '@/components/ui/glass-surface';
import { PressableScale } from '@/components/ui/pressable-scale';
import { COLORS, MOTION, SIZES, SPACING, TYPOGRAPHY } from '@/theme';

export type TabName = 'library' | 'schedule' | 'playlists' | 'groups' | 'profile';

export const TABS: { name: TabName; href: `/${TabName}`; label: string; icon: LucideIcon }[] = [
  { name: 'library', href: '/library', label: 'Library', icon: LibraryBig },
  { name: 'schedule', href: '/schedule', label: 'Schedule', icon: CalendarDays },
  { name: 'playlists', href: '/playlists', label: 'Playlists', icon: ListMusic },
  { name: 'groups', href: '/groups', label: 'Groups', icon: UsersRound },
  { name: 'profile', href: '/profile', label: 'Profile', icon: CircleUserRound },
];

type TabButtonProps = TabTriggerSlotProps & { label: string; icon: LucideIcon };

const TabButton = forwardRef<ComponentRef<typeof Pressable>, TabButtonProps>(function TabButton(
  { label, icon: Icon, isFocused, style: _triggerStyle, ...rest },
  ref,
): ReactElement {
  const color = isFocused ? COLORS.action.onNegative : COLORS.text.secondary;

  // TabTrigger hands its own row layout down through asChild; the bar's layout is ours.
  return (
    <PressableScale
      pressScale={MOTION.press.scale.icon}
      ref={ref}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={label}
      {...rest}
      style={[styles.tab, isFocused && styles.tabActive]}
    >
      <Icon size={22} color={color} strokeWidth={isFocused ? 2.4 : 2} />
      <AppText variant="caption" color={color} style={[styles.label, isFocused && styles.labelActive]}>
        {label}
      </AppText>
    </PressableScale>
  );
});

/**
 * Floating liquid glass bar: clear glass with a bright top edge and a faint warm glare, so the page shows through it.
 * Joining with a code lives in the Playlists and Groups headers.
 */
export const TabBar = (): ReactElement => {
  const insets = useSafeAreaInsets();

  return (
    <View pointerEvents="box-none" style={[styles.dock, { paddingBottom: Math.max(insets.bottom, SPACING.lg) }]}>
      <View style={styles.bar}>
        {/* The glass clips what it holds, so it sits behind the row. */}
        <GlassSurface intensity={30} wash="transparent" style={styles.glass}>
          <LinearGradient colors={GLASS_SHEEN} locations={GLASS_STOPS} style={StyleSheet.absoluteFill} />
          <LinearGradient colors={GLARE} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <View style={styles.edge} />
        </GlassSurface>
        {TABS.map((tab) => (
          <TabTrigger key={tab.name} name={tab.name} asChild>
            <TabButton label={tab.label} icon={tab.icon} />
          </TabTrigger>
        ))}
      </View>
    </View>
  );
};

/** Light at the top, smoked plum at the bottom, like the designs' liquid glass. */
const GLASS_SHEEN = ['rgba(255, 247, 241, 0.16)', 'rgba(255, 247, 241, 0.05)', 'rgba(26, 18, 32, 0.30)'] as const;
const GLASS_STOPS = [0, 0.45, 1] as const;
const GLARE = ['rgba(255, 255, 255, 0.14)', 'rgba(255, 255, 255, 0)', 'rgba(255, 194, 26, 0.10)'] as const;

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingHorizontal: SPACING.md },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    width: '100%',
    maxWidth: 520,
    height: SIZES.tabBarHeight,
    padding: 6,
  },
  glass: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: SIZES.radius.pill,
    borderColor: 'rgba(255, 247, 241, 0.30)',
    borderBottomColor: 'rgba(255, 247, 241, 0.10)',
  },
  edge: {
    position: 'absolute',
    top: 0,
    left: 22,
    right: 22,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
  },
  tab: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: SIZES.radius.pill },
  tabActive: { backgroundColor: COLORS.action.negative },
  label: { fontSize: 11, lineHeight: 13 },
  labelActive: { ...TYPOGRAPHY.bodyStrong, fontSize: 11, lineHeight: 13 },
});
