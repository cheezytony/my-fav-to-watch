import { BellRing } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { useWebPush } from '@/hooks/use-web-push';
import { COLORS, SIZES, SPACING } from '@/theme';

/**
 * Offers web push for "did you watch it?" asks on this browser. Says plainly when it can't: the
 * phone apps, an iPhone tab that isn't on the Home Screen, or a browser that blocked it.
 */
export const PushCard = (): ReactElement | null => {
  const push = useWebPush();

  if (push.state === null || push.state === 'unsupported' || push.state === 'no-server') {
    return null;
  }

  const body: Record<typeof push.state, string> = {
    off: 'Get a notification on this device when a watch ends, so you can mark it watched or move it.',
    on: 'Reminders are on for this device. You’ll get a notification when a watch ends.',
    blocked: 'This browser blocked notifications for this site. Allow them in the browser’s site settings to get reminders.',
    'install-first': 'On iPhone and iPad, add My Fav to Watch to your Home Screen from the Share menu, then open it from there to turn on reminders.',
  };

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <BellRing size={20} color={COLORS.action.highlight} />
        <AppText variant="body" color={COLORS.text.secondary} style={styles.flex}>
          {body[push.state]}
        </AppText>
      </View>
      {push.state === 'off' ? <Button label="Turn on reminders" tone="positive" size="md" loading={push.busy} onPress={() => void push.turnOn()} /> : null}
      {push.state === 'on' ? <Button label="Turn off reminders" tone="ghost" size="md" loading={push.busy} onPress={() => void push.turnOff()} /> : null}
      {push.error ? (
        <AppText variant="caption" color={COLORS.text.accent} accessibilityLiveRegion="polite">
          {push.error}
        </AppText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { gap: SPACING.sm, padding: SPACING.md, borderRadius: SIZES.radius.lg, backgroundColor: COLORS.bg.surfaceSoft },
  row: { flexDirection: 'row', gap: SPACING.sm, alignItems: 'flex-start' },
  flex: { flex: 1 },
});
