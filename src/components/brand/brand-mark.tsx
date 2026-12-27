import { type ReactElement, useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Ellipse, G, Path, Rect } from 'react-native-svg';
import { PALETTE } from '@/theme';

type BrandMarkProps = {
  size?: number;
  /** While something loads, the music note rocks against the spines. It stays still under Reduce Motion. */
  animated?: boolean;
  /** Cream spines and a light ember note for the dark app, ink spines and an ember note on light backgrounds. */
  onDark?: boolean;
};

const ROCK_MS = 700;

/**
 * The My Fav to Watch mark: three book spines on a shelf with a music note leaning on them,
 * so films, shows and music share one shelf. Drawn from the brand kit's mark.svg.
 */
export const BrandMark = ({ size = 64, animated = false, onDark = true }: BrandMarkProps): ReactElement => {
  const reduceMotion = useReducedMotion();
  const tilt = useSharedValue(0);
  const spines = onDark ? PALETTE.cream : PALETTE.ink;
  const note = onDark ? PALETTE.emberLight : PALETTE.redOrange;

  useEffect(() => {
    if (!animated || reduceMotion) {
      tilt.set(0);

      return;
    }

    tilt.set(
      withRepeat(
        withSequence(withTiming(-6, { duration: ROCK_MS, easing: Easing.inOut(Easing.quad) }), withTiming(2, { duration: ROCK_MS, easing: Easing.inOut(Easing.quad) })),
        -1,
        true,
      ),
    );
  }, [animated, reduceMotion, tilt]);

  // The note rocks about its foot, where it rests on the shelf.
  const noteStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: size * 0.25 }, { translateY: size * 0.33 }, { rotate: `${tilt.get()}deg` }, { translateX: -size * 0.25 }, { translateY: -size * 0.33 }],
  }));

  return (
    <View accessibilityRole="image" accessibilityLabel="My Fav to Watch" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 256 256" style={{ position: 'absolute' }}>
        <G transform="translate(-6 -2)" fill={spines}>
          <Rect x={36} y={72} width={36} height={140} rx={10} />
          <Rect x={80} y={48} width={36} height={164} rx={10} />
          <Rect x={124} y={88} width={36} height={124} rx={10} />
          <Rect x={24} y={208} width={216} height={20} rx={10} />
        </G>
      </Svg>
      <Animated.View style={[{ position: 'absolute', width: size, height: size }, noteStyle]}>
        <Svg width={size} height={size} viewBox="0 0 256 256">
          <G transform="translate(-6 -2)">
            <G transform="translate(10 4) rotate(-18 196 210)" fill={note}>
              <Ellipse cx={190} cy={186} rx={24} ry={18} transform="rotate(-20 190 186)" />
              <Rect x={200} y={58} width={14} height={128} rx={7} />
              <Path d="M207 58 C210 88 244 92 240 132 C234 112 222 106 207 104 Z" />
            </G>
          </G>
        </Svg>
      </Animated.View>
    </View>
  );
};
