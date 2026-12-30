import { type ReactElement, type ReactNode, useState } from 'react';
import { type LayoutChangeEvent, Platform, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { SIZE_TIMING } from './transitions';

type AutoSizeProps = {
  /**
   * The content. With `fill`, a function that draws it either at its natural size (`stretched` false, to be
   * measured) or stretched to the box (`stretched` true, to be seen).
   */
  children: ReactNode | ((stretched: boolean) => ReactNode);
  /**
   * Which way it follows its content. `height` for a block whose content grows and shrinks; `width` for
   * something in a row, such as a button whose label changes, so the row's other parts slide to make room.
   */
  axis?: 'height' | 'width';
  /**
   * With `axis="width"`: the content stretches to the gliding width instead of being uncovered by it, so a
   * pill button grows and shrinks as a whole.
   */
  fill?: boolean;
  style?: StyleProp<ViewStyle>;
};

const IS_WEB = Platform.OS === 'web';

/** Hidden from sight, touch, focus and screen readers; there only to be measured. */
const measurerProps = IS_WEB
  ? ({ 'aria-hidden': true, pointerEvents: 'none' } as const)
  : ({ accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', pointerEvents: 'none' } as const);

/**
 * Glides to its content's new size whenever the content grows or shrinks, instead of snapping, so whatever
 * shares its row or column moves smoothly too. With reduced motion turned on it simply takes the new size.
 */
export const AutoSize = ({ children, axis = 'height', fill = false, style }: AutoSizeProps): ReactElement => {
  const reduceMotion = useReducedMotion();
  const width = useSharedValue(-1);
  const height = useSharedValue(-1);
  const moving = useSharedValue(0);
  // On phones, a sideways one measures its content out of the row's flow, so the content can grow past the width it has now.
  const [measured, setMeasured] = useState(false);
  const horizontal = axis === 'width';
  const stretch = horizontal && fill;
  const draw = (stretched: boolean): ReactNode => (typeof children === 'function' ? children(stretched) : children);

  const glide = (value: SharedValue<number>, next: number): void => {
    if (value.get() < 0 || reduceMotion) {
      value.set(next);

      return;
    }

    if (Math.abs(value.get() - next) < 0.5) {
      return;
    }

    moving.set(moving.get() + 1);
    value.set(withTiming(next, SIZE_TIMING, () => moving.set(Math.max(0, moving.get() - 1))));
  };

  const onLayout = (event: LayoutChangeEvent): void => {
    const layout = event.nativeEvent.layout;

    if (horizontal) {
      glide(width, layout.width);
    }

    glide(height, layout.height);

    if (!measured) {
      setMeasured(true);
    }
  };

  const animatedStyle = useAnimatedStyle(() => {
    const clip = moving.get() > 0 ? 'hidden' : 'visible';

    if (horizontal) {
      return {
        width: width.get() < 0 ? 'auto' : width.get(),
        height: height.get() < 0 ? 'auto' : height.get(),
        overflow: clip,
      } as ViewStyle;
    }

    return { height: height.get() < 0 ? 'auto' : height.get(), overflow: clip } as ViewStyle;
  });

  if (stretch) {
    // A hidden copy at its natural size tells the box where to glide; the copy people see fills the box.
    return (
      <Animated.View style={[styles.horizontalStretch, style, animatedStyle]}>
        <View {...measurerProps} onLayout={onLayout} style={[styles.measurer, IS_WEB && styles.invisible]}>
          {draw(false)}
        </View>
        <View style={styles.stretched}>{draw(true)}</View>
      </Animated.View>
    );
  }

  const inner = horizontal ? [styles.row, !IS_WEB && measured && styles.lifted] : styles.column;

  return (
    <Animated.View style={[horizontal && styles.horizontal, style, animatedStyle]}>
      <View onLayout={onLayout} style={inner}>
        {draw(false)}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  // Content keeps its own height, so it can be measured while the box glides to it.
  horizontal: { flexDirection: 'row', alignItems: 'flex-start' },
  column: { flexShrink: 0 },
  row: { flexShrink: 0 },
  lifted: { position: 'absolute', left: 0, top: 0 },
  // In a row, so phones measure the hidden copy at its own width rather than the box's.
  horizontalStretch: { flexDirection: 'row' },
  measurer: { position: 'absolute', left: 0, top: 0, flexDirection: 'row', opacity: 0 },
  // On the web the copy keeps its natural width whatever the box's width, and stays out of the tab order.
  invisible: { visibility: 'hidden', width: 'max-content' } as unknown as ViewStyle,
  stretched: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
});
