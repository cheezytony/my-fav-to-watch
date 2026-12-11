import type { ReactElement } from 'react';
import { Circle, Ellipse, G } from 'react-native-svg';

type FlowerProps = {
  cx: number;
  cy: number;
  r: number;
  color: string;
  center?: string;
  petals?: number;
  rotate?: number;
  opacity?: number;
};

/** A flat flower: rotated oval petals around a round centre. Shared by every illustration. */
export const Flower = ({ cx, cy, r, color, center = '#FFC21A', petals = 6, rotate = 0, opacity = 1 }: FlowerProps): ReactElement => (
  <G opacity={opacity}>
    {Array.from({ length: petals }, (_, index) => (
      <Ellipse
        key={index}
        cx={cx}
        cy={cy - r * 0.52}
        rx={r * 0.34}
        ry={r * 0.52}
        fill={color}
        transform={`rotate(${rotate + (360 / petals) * index} ${cx} ${cy})`}
      />
    ))}
    <Circle cx={cx} cy={cy} r={r * 0.3} fill={center} />
  </G>
);

type LeafProps = { x: number; y: number; size: number; angle: number; color?: string };

export const Leaf = ({ x, y, size, angle, color = '#18A957' }: LeafProps): ReactElement => (
  <Ellipse cx={x} cy={y - size / 2} rx={size * 0.28} ry={size / 2} fill={color} transform={`rotate(${angle} ${x} ${y})`} />
);
