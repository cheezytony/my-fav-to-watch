import { LinearGradient } from 'expo-linear-gradient';
import { type ReactElement, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { Flower } from '@/components/illustrations/flower';
import { GRADIENTS, type GradientName, MESH, type MeshName } from '@/theme';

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

/**
 * A soft mesh: a linear gradient under four large radial blooms of floral colour.
 * Drawn with SVG so it looks the same on iOS, Android and the web.
 */
export const MeshBackground = ({ mesh = 'garden', base = 'petal', flowers = false }: MeshBackgroundProps): ReactElement => {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const colors = MESH[mesh];

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient colors={GRADIENTS[base]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
        <Defs>
          {colors.map((color, index) => (
            <RadialGradient key={color + index} id={`${id}b${index}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={color} stopOpacity={0.85} />
              <Stop offset="0.55" stopColor={color} stopOpacity={0.35} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {BLOBS.map((blob, index) => (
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
