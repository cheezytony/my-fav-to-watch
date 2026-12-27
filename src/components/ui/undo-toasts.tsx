import { X } from 'lucide-react-native';
import { type ReactElement, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dismissNote, pressUndo, type UndoNote } from '@/features/undo/undo-notes';
import { useUndoNotes } from '@/hooks/use-undo-notes';
import { COLORS, MOTION, PALETTE, SIZES, SPACING } from '@/theme';
import { AppText } from './app-text';
import { PressableScale } from './pressable-scale';

/** At most this many pop-ups show at once, the newest at the bottom; older ones keep counting down. */
export const MAX_SHOWN_NOTES = 3;

/** Where the pop-up ends up as its time runs out: still readable, still easy to press. */
const FADE_TO = 0.55;
const SHRINK_TO = 0.92;
const ENTER_MS = 220;
const TICK_MS = 250;

const secondsLeft = (endsAt: number): number => Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));

/** The whole seconds left, re-read a few times a second. */
const useSecondsLeft = (endsAt: number): number => {
  const [seconds, setSeconds] = useState(() => secondsLeft(endsAt));

  useEffect(() => {
    const timer = setInterval(() => setSeconds(secondsLeft(endsAt)), TICK_MS);

    return () => clearInterval(timer);
  }, [endsAt]);

  return seconds;
};

type DoneNote = Extract<UndoNote, { kind: 'done' }>;
type FailedNote = Extract<UndoNote, { kind: 'failed' }>;

/**
 * One saved change: what it did, the seconds left to undo it, and Undo. As the time runs out the
 * bar along its foot shrinks away and the pop-up slowly fades and shrinks a little. With reduced
 * motion it stays still and only the number counts down. Undo turns into a spinner while the
 * opposite change is sent.
 */
const DoneToast = ({ note }: { note: DoneNote }): ReactElement => {
  const reduceMotion = useReducedMotion();
  const seconds = useSecondsLeft(note.endsAt);
  const total = note.endsAt - note.startedAt;
  // How far through its time the change is, 0 to 1, picked up where it stands if this remounts.
  const elapsed = useSharedValue(Math.min(1, Math.max(0, (Date.now() - note.startedAt) / total)));
  const entered = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) {
      entered.set(1);

      return;
    }

    entered.set(withTiming(1, { duration: ENTER_MS, easing: Easing.out(Easing.cubic) }));
    elapsed.set(withTiming(1, { duration: Math.max(0, note.endsAt - Date.now()), easing: Easing.linear }));
  }, [elapsed, entered, note.endsAt, reduceMotion]);

  const cardStyle = useAnimatedStyle(() => {
    if (reduceMotion) {
      return { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] };
    }

    // Eases in, so most of the fade and shrink happens near the end.
    const late = elapsed.get() * elapsed.get();

    return {
      opacity: entered.get() * (1 - (1 - FADE_TO) * late),
      transform: [{ translateY: (1 - entered.get()) * MOTION.reveal.riseBy }, { scale: 1 - (1 - SHRINK_TO) * late }],
    };
  });

  const barStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 - elapsed.get() }] }));

  const what = note.label.body ? `${note.label.done}: ${note.label.body}` : note.label.done;

  return (
    <Animated.View style={[styles.card, cardStyle]} accessibilityLabel={note.undoing ? `Undoing: ${what}` : `${what}. ${seconds} seconds to undo.`}>
      <View style={styles.row}>
        <View style={styles.timer} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <AppText variant="bodyStrong" color={COLORS.text.inverse}>
            {String(seconds)}
          </AppText>
        </View>
        <View style={styles.text} accessibilityLiveRegion="polite">
          <AppText variant="label" color={COLORS.text.inverse} numberOfLines={1}>
            {note.label.done}
          </AppText>
          {note.label.body ? (
            <AppText variant="caption" color={INVERSE_SOFT} numberOfLines={1}>
              {note.label.body}
            </AppText>
          ) : null}
        </View>
        <PressableScale
          pressScale={MOTION.press.scale.button}
          accessibilityRole="button"
          accessibilityLabel={`Undo: ${what}`}
          accessibilityHint={`${seconds} seconds left.`}
          accessibilityState={{ busy: note.undoing, disabled: note.undoing }}
          disabled={note.undoing}
          hitSlop={8}
          onPress={() => void pressUndo(note.id)}
          style={({ pressed }) => [styles.undo, pressed && styles.undoPressed]}
        >
          {note.undoing ? (
            <ActivityIndicator size="small" color={COLORS.text.primary} />
          ) : (
            <AppText variant="button" color={COLORS.text.primary}>
              Undo
            </AppText>
          )}
        </PressableScale>
      </View>
      {reduceMotion ? null : (
        <View style={styles.track}>
          <Animated.View style={[styles.bar, barStyle]} />
        </View>
      )}
    </Animated.View>
  );
};

/** A change, or its Undo, that the server refused. The screen shows what the server holds. Goes away by itself. */
const FailedToast = ({ note }: { note: FailedNote }): ReactElement => (
  <View style={[styles.card, styles.failed]} accessibilityRole="alert">
    <View style={styles.row}>
      <View style={styles.text} accessibilityLiveRegion="assertive">
        <AppText variant="label" color={COLORS.text.inverse} numberOfLines={1}>
          {note.label.body ? `${note.label.failed}: ${note.label.body}` : note.label.failed}
        </AppText>
        <AppText variant="caption" color={INVERSE_SOFT} numberOfLines={2}>
          {note.label.failed === 'Couldn’t undo that' ? `${note.message} The change stays.` : `${note.message} It’s back as it was.`}
        </AppText>
      </View>
      <PressableScale
        pressScale={MOTION.press.scale.icon}
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        hitSlop={8}
        onPress={() => dismissNote(note.id)}
        style={styles.dismiss}
      >
        <X size={SIZES.icon.sm} color={COLORS.text.inverse} />
      </PressableScale>
    </View>
  </View>
);

/**
 * The Undo pop-ups above everything else, near the bottom of the screen: one for each recent change
 * that can still be undone, and a note for any the server refused.
 */
export const UndoToasts = (): ReactElement | null => {
  const notes = useUndoNotes();
  const insets = useSafeAreaInsets();

  if (notes.length === 0) {
    return null;
  }

  return (
    <View style={[styles.layer, { bottom: insets.bottom + SIZES.tabBarHeight + SPACING.lg }]}>
      {notes.slice(-MAX_SHOWN_NOTES).map((note) =>
        note.kind === 'done' ? <DoneToast key={note.id} note={note} /> : <FailedToast key={note.id} note={note} />,
      )}
    </View>
  );
};

const INVERSE_SOFT = 'rgba(255, 255, 255, 0.72)';

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
    left: SPACING.lg,
    right: SPACING.lg,
    alignItems: 'center',
    gap: SPACING.sm,
    zIndex: 1000,
    pointerEvents: 'box-none',
  },
  card: {
    width: '100%',
    maxWidth: 480,
    borderRadius: SIZES.radius.md,
    backgroundColor: PALETTE.ink,
    overflow: 'hidden',
    shadowColor: PALETTE.black,
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  failed: { backgroundColor: COLORS.action.danger },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.md, paddingHorizontal: SPACING.md },
  timer: {
    width: SIZES.control.sm,
    height: SIZES.control.sm,
    borderRadius: SIZES.radius.pill,
    borderWidth: 2,
    borderColor: PALETTE.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, minWidth: 0, gap: SPACING.xxs },
  undo: {
    minHeight: SIZES.control.sm,
    paddingHorizontal: SPACING.lg,
    borderRadius: SIZES.radius.pill,
    backgroundColor: PALETTE.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  undoPressed: { opacity: 0.85 },
  dismiss: { width: SIZES.control.sm, height: SIZES.control.sm, alignItems: 'center', justifyContent: 'center' },
  track: { height: 3, backgroundColor: 'rgba(255, 255, 255, 0.12)' },
  bar: { height: 3, width: '100%', backgroundColor: PALETTE.yellow, transformOrigin: 'left' },
});
