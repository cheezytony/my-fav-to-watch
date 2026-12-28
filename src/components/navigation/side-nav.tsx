import { router } from 'expo-router';
import { TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { ScanLine } from 'lucide-react-native';
import { type ComponentRef, forwardRef, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandMark } from '@/components/brand/brand-mark';
import { Avatar } from '@/components/media/avatar';
import { AppText } from '@/components/ui/app-text';
import { GlassSurface } from '@/components/ui/glass-surface';
import { PressableScale } from '@/components/ui/pressable-scale';
import { useCurrentUser } from '@/context/auth-context';
import type { ScreenLayout } from '@/hooks/use-screen-layout';
import { COLORS, MOTION, SIZES, SPACING, TYPOGRAPHY } from '@/theme';
import { TABS } from './tab-bar';

type NavItemProps = TabTriggerSlotProps & { label: string; icon: (typeof TABS)[number]['icon']; compact: boolean };

const NavItem = forwardRef<ComponentRef<typeof Pressable>, NavItemProps>(function NavItem(
  { label, icon: Icon, compact, isFocused, style: _triggerStyle, ...rest },
  ref,
): ReactElement {
  const color = isFocused ? COLORS.action.onNegative : COLORS.text.secondary;

  // TabTrigger hands its own row layout down through asChild; the nav's layout is ours.
  return (
    <PressableScale
      pressScale={MOTION.press.scale.icon}
      ref={ref}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={label}
      {...rest}
      style={compact ? styles.railItem : [styles.sideItem, isFocused && styles.active]}
    >
      {compact ? (
        <>
          <View style={[styles.railPill, isFocused && styles.active]}>
            <Icon size={22} color={color} strokeWidth={isFocused ? 2.4 : 2} />
          </View>
          <AppText variant="caption" color={isFocused ? COLORS.text.primary : COLORS.text.secondary} style={[styles.railLabel, isFocused && styles.bold]}>
            {label}
          </AppText>
        </>
      ) : (
        <>
          <Icon size={20} color={color} strokeWidth={isFocused ? 2.4 : 2} />
          <AppText variant="buttonSmall" color={isFocused ? COLORS.action.onNegative : COLORS.text.primary}>
            {label}
          </AppText>
        </>
      )}
    </PressableScale>
  );
});

const Wordmark = (): ReactElement => (
  <View>
    <AppText variant="heading" style={styles.wordmarkTop}>
      my <AppText variant="heading" color={COLORS.text.accent} style={styles.wordmarkTop}>fav</AppText>
    </AppText>
    <AppText variant="caption" color={COLORS.text.secondary}>
      to watch
    </AppText>
  </View>
);

/**
 * Navigation down the left edge on tablets and bigger screens: a slim rail of icons on a tablet,
 * a full side nav with the wordmark, labels and the join button on a laptop or larger.
 */
export const SideNav = ({ layout }: { layout: ScreenLayout }): ReactElement => {
  const insets = useSafeAreaInsets();
  const user = useCurrentUser();
  const compact = layout.nav === 'rail';
  const openJoin = (): void => router.push('/sheets/join');

  return (
    <View style={[styles.nav, { width: layout.navWidth, paddingTop: insets.top + SPACING.xl, paddingBottom: insets.bottom + SPACING.xl }]}>
      <GlassSurface style={styles.glass} />
      <View style={compact ? styles.brandRail : styles.brandSide}>
        <BrandMark size={compact ? 40 : 34} />
        {compact ? null : <Wordmark />}
      </View>
      <View accessibilityRole="tablist" accessibilityLabel="Main" style={compact ? styles.railList : styles.sideList}>
        {TABS.map((tab) => (
          <TabTrigger key={tab.name} name={tab.name} asChild>
            <NavItem label={tab.label} icon={tab.icon} compact={compact} />
          </TabTrigger>
        ))}
      </View>
      {compact ? (
        <PressableScale pressScale={MOTION.press.scale.icon} accessibilityRole="button" accessibilityLabel="Join with a code or QR" onPress={openJoin} style={styles.railItem}>
          <View style={styles.joinRound}>
            <ScanLine size={24} color={COLORS.text.inverse} strokeWidth={2.4} />
          </View>
          <AppText variant="caption" style={styles.railLabel}>
            Join
          </AppText>
        </PressableScale>
      ) : (
        <PressableScale pressScale={MOTION.press.scale.card} accessibilityRole="button" accessibilityLabel="Join with a code or QR" onPress={openJoin} style={styles.joinCard}>
          <View style={styles.joinSmall}>
            <ScanLine size={18} color={COLORS.text.inverse} strokeWidth={2.4} />
          </View>
          <View style={styles.flex}>
            <AppText variant="buttonSmall">Join with a code</AppText>
            <AppText variant="caption" color={COLORS.text.secondary}>
              Type it or scan a QR
            </AppText>
          </View>
        </PressableScale>
      )}
      <View style={styles.flex} />
      <PressableScale
        pressScale={MOTION.press.scale.card}
        accessibilityRole="button"
        accessibilityLabel="Open your profile"
        onPress={() => router.push('/profile')}
        style={compact ? styles.meRail : styles.meSide}
      >
        <Avatar user={user} size={compact ? 40 : 38} />
        {compact ? null : (
          <View style={styles.flex}>
            <AppText variant="buttonSmall" numberOfLines={1}>
              {user.name}
            </AppText>
            <AppText variant="caption" color={COLORS.text.secondary} numberOfLines={1}>
              {`@${user.handle}`}
            </AppText>
          </View>
        )}
      </PressableScale>
    </View>
  );
};

const styles = StyleSheet.create({
  nav: { height: '100%', gap: SPACING.sm, paddingHorizontal: SPACING.lg },
  glass: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderWidth: 0, borderRightWidth: 1, borderRightColor: COLORS.border.subtle },
  brandRail: { alignItems: 'center', marginBottom: SPACING.md },
  brandSide: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingHorizontal: SPACING.xs, paddingBottom: SPACING.xl },
  railList: { alignItems: 'center', gap: SPACING.sm },
  sideList: { gap: SPACING.xs },
  railItem: { alignItems: 'center', gap: SPACING.xs, paddingVertical: SPACING.xs, alignSelf: 'center' },
  railPill: { width: 52, height: 32, borderRadius: SIZES.radius.pill, alignItems: 'center', justifyContent: 'center' },
  railLabel: { fontSize: 11, lineHeight: 13 },
  bold: { ...TYPOGRAPHY.bodyStrong, fontSize: 11, lineHeight: 13 },
  sideItem: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, height: 46, paddingHorizontal: 14, borderRadius: SIZES.radius.pill },
  active: { backgroundColor: COLORS.action.negative },
  joinRound: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.action.active, marginTop: SPACING.sm },
  joinCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginTop: SPACING.md,
    padding: 10,
    borderRadius: SIZES.radius.pill,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    backgroundColor: COLORS.bg.control,
  },
  joinSmall: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.action.active },
  flex: { flex: 1 },
  meRail: { alignSelf: 'center' },
  meSide: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, padding: SPACING.sm, borderRadius: SIZES.radius.pill },
  wordmarkTop: { lineHeight: 20 },
});
