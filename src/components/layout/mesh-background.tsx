import { LinearGradient } from 'expo-linear-gradient';
import { type ReactElement, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { Flower } from '@/components/illustrations/flower';
import { useTone } from '@/context/tone-context';
import { GRADIENTS, type GradientName, MESH, type MeshName, NIGHT_MESH, NIGHT_STOPS } from '@/theme';

type MeshBackgroundProps = {
  mesh?: MeshName;
  base?: GradientName;
  /** Adds a few faint flowers over the mesh. */
  flowers?: boolean;
};

const BLOBS = [
  { cx: 12, cy: 8, r: 62 },
  { cx: 92, cy: 18, r: 58 },
  { cx: 18, cy: 78, r: 56 },
  { cx: 88, cy: 88, r: 64 },
];

/** In the dark app the shapes are smaller and scattered, and kept faint so text on the glass stays readable. */
const NIGHT_BLOBS = [
  { cx: 8, cy: 6, r: 44 },
  { cx: 94, cy: 30, r: 38 },
  { cx: 22, cy: 64, r: 30 },
  { cx: 80, cy: 92, r: 46 },
];

const STOPS = {
  light: [0.85, 0.35],
  dark: [0.42, 0.14],
} as const;

/**
 * A soft mesh: a linear gradient under four large radial blooms of colour. Onboarding uses the light
 * floral meshes; the dark app swaps in the plum night gradient with warm ember, wine and rose shapes.
 * Drawn with SVG so it looks the same on iOS, Android and the web.
 */
export const MeshBackground = ({ mesh = 'garden', base = 'petal', flowers = false }: MeshBackgroundProps): ReactElement => {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const tone = useTone();
  const isDark = tone === 'dark';
  const colors = isDark ? NIGHT_MESH[mesh] : MESH[mesh];
  const blobs = isDark ? NIGHT_BLOBS : BLOBS;
  const [inner, middle] = STOPS[tone];

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {isDark ? (
        <LinearGradient colors={GRADIENTS.night} locations={NIGHT_STOPS} start={{ x: 0, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
      ) : (
        <LinearGradient colors={GRADIENTS[base]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      )}
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
        <Defs>
          {colors.map((color, index) => (
            <RadialGradient key={color + index} id={`${id}b${index}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={color} stopOpacity={inner} />
              <Stop offset="0.55" stopColor={color} stopOpacity={middle} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {blobs.map((blob, index) => (
          <Circle key={index} cx={blob.cx} cy={blob.cy} r={blob.r} fill={`url(#${id}b${index})`} />
        ))}
      </Svg>
      {flowers ? (
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Flower cx={36} cy={120} r={18} color="#FFFFFF" center="#FFFFFF" opacity={0.35} />
          <Flower cx={330} cy={70} r={24} color="#FFFFFF" center="#FFFFFF" opacity={0.3} rotate={14} />
          <Flower cx={300} cy={520} r={16} color="#FFFFFF" center="#FFFFFF" opacity={0.3} />
          <Flower cx={60} cy={640} r={22} color="#FFFFFF" center="#FFFFFF" opacity={0.25} rotate={20} />
        </Svg>
      ) : null}
    </View>
  );
};
