import type { ReactElement } from 'react';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { Flower, Leaf } from './flower';

type IllustrationProps = { size?: number };

const ink = '#1D1424';
const cream = '#FFF7E8';

/** Popcorn bucket and clapperboard with flowers growing out: "log what you watch". */
export const WatchIllustration = ({ size = 280 }: IllustrationProps): ReactElement => (
  <Svg width={size} height={size * 0.86} viewBox="0 0 320 276" accessibilityRole="image" accessibilityLabel="A popcorn bucket full of flowers next to a film clapperboard">
    <Circle cx={160} cy={150} r={118} fill="#FFFFFF" opacity={0.35} />
    <G transform="rotate(-12 96 150)">
      <Rect x={40} y={118} width={120} height={86} rx={10} fill={ink} />
      <Rect x={40} y={96} width={120} height={26} rx={6} fill={cream} />
      {[0, 1, 2, 3, 4].map((i) => (
        <Path key={i} d={`M${48 + i * 24} 96 l14 0 l-10 26 l-14 0 z`} fill={ink} />
      ))}
      <Rect x={56} y={140} width={60} height={8} rx={4} fill="#FFC21A" />
      <Rect x={56} y={158} width={84} height={8} rx={4} fill="#FF8FAB" />
      <Rect x={56} y={176} width={40} height={8} rx={4} fill="#FFFFFF" opacity={0.6} />
    </G>
    <Leaf x={196} y={112} size={46} angle={-30} />
    <Leaf x={226} y={110} size={40} angle={32} color="#0E8443" />
    <Flower cx={184} cy={84} r={26} color="#FF8FAB" />
    <Flower cx={226} cy={70} r={30} color="#FFC21A" center="#FF4D2E" petals={7} rotate={12} />
    <Flower cx={256} cy={104} r={20} color="#B49BFF" />
    {[176, 198, 220, 242, 262].map((x, i) => (
      <Circle key={x} cx={x} cy={124 - (i % 2) * 6} r={13} fill={cream} />
    ))}
    <Path d="M164 128 L274 128 L258 246 Q257 254 249 254 L189 254 Q181 254 180 246 Z" fill="#FF4D2E" />
    <Path d="M190 128 L204 128 L202 254 L194 254 Z" fill={cream} />
    <Path d="M226 128 L240 128 L232 254 L224 254 Z" fill={cream} />
    <Path d="M262 128 L274 128 L270 160 L259 254 L254 254 Z" fill={cream} opacity={0.9} />
    <Circle cx={68} cy={58} r={6} fill="#FFC21A" />
    <Circle cx={290} cy={190} r={5} fill="#FF8FAB" />
    <Flower cx={58} cy={232} r={14} color="#FF7A1A" opacity={0.9} />
  </Svg>
);

/** Headphones around a record with blossoms: "and what you listen to". */
export const ListenIllustration = ({ size = 280 }: IllustrationProps): ReactElement => (
  <Svg width={size} height={size * 0.86} viewBox="0 0 320 276" accessibilityRole="image" accessibilityLabel="Headphones around a vinyl record with flowers">
    <Circle cx={160} cy={150} r={118} fill="#FFFFFF" opacity={0.35} />
    <Circle cx={160} cy={160} r={78} fill={ink} />
    {[66, 56, 46, 36].map((r) => (
      <Circle key={r} cx={160} cy={160} r={r} fill="none" stroke="#3A2E44" strokeWidth={2} />
    ))}
    <Circle cx={160} cy={160} r={24} fill="#FFC21A" />
    <Circle cx={160} cy={160} r={5} fill={ink} />
    <Path d="M70 170 Q70 62 160 62 Q250 62 250 170" stroke="#FF7A1A" strokeWidth={14} fill="none" strokeLinecap="round" />
    <Rect x={50} y={150} width={42} height={70} rx={18} fill="#FF4D2E" />
    <Rect x={228} y={150} width={42} height={70} rx={18} fill="#FF4D2E" />
    <Rect x={60} y={162} width={22} height={46} rx={10} fill="#FF8FAB" />
    <Rect x={238} y={162} width={22} height={46} rx={10} fill="#FF8FAB" />
    <Leaf x={112} y={70} size={30} angle={-50} />
    <Flower cx={100} cy={58} r={22} color="#FFC21A" center="#FF4D2E" />
    <Flower cx={226} cy={56} r={18} color="#B49BFF" />
    <Leaf x={240} y={70} size={26} angle={50} color="#0E8443" />
    <G fill={ink}>
      <Circle cx={276} cy={98} r={8} />
      <Rect x={282} y={62} width={4} height={38} />
      <Path d="M282 62 q14 4 14 18 q-6 -8 -14 -8 z" />
      <Circle cx={40} cy={110} r={6} />
      <Rect x={44} y={82} width={3.5} height={30} />
    </G>
    <Flower cx={286} cy={226} r={16} color="#FF8FAB" />
    <Flower cx={36} cy={244} r={12} color="#18A957" center="#FFF2B8" />
  </Svg>
);

/** Two phones swapping a QR code under a shower of petals: "share with friends". */
export const ShareIllustration = ({ size = 280 }: IllustrationProps): ReactElement => (
  <Svg width={size} height={size * 0.86} viewBox="0 0 320 276" accessibilityRole="image" accessibilityLabel="Two phones sharing a QR code with petals between them">
    <Circle cx={160} cy={150} r={118} fill="#FFFFFF" opacity={0.35} />
    <G transform="rotate(-10 104 160)">
      <Rect x={50} y={70} width={104} height={186} rx={22} fill={ink} />
      <Rect x={58} y={84} width={88} height={158} rx={14} fill={cream} />
      <Rect x={72} y={112} width={60} height={60} rx={6} fill="#FFFFFF" />
      {[0, 1, 2, 3, 4, 5].map((row) =>
        [0, 1, 2, 3, 4, 5].map((col) =>
          (row * 7 + col * 3) % 5 < 2 || (row < 2 && col < 2) || (row < 2 && col > 3) || (row > 3 && col < 2) ? (
            <Rect key={`${row}-${col}`} x={76 + col * 9} y={116 + row * 9} width={8} height={8} rx={1.5} fill={ink} />
          ) : null,
        ),
      )}
      <Rect x={72} y={186} width={60} height={10} rx={5} fill="#FF7A1A" />
      <Rect x={82} y={204} width={40} height={8} rx={4} fill="#FFC21A" />
    </G>
    <G transform="rotate(10 222 160)">
      <Rect x={170} y={70} width={104} height={186} rx={22} fill="#FF4D2E" />
      <Rect x={178} y={84} width={88} height={158} rx={14} fill="#FFE3C7" />
      <Circle cx={222} cy={132} r={26} fill="#18A957" />
      <Path d="M210 132 l8 8 l16 -17" stroke="#FFFFFF" strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Rect x={192} y={178} width={60} height={10} rx={5} fill={ink} />
      <Rect x={202} y={196} width={40} height={8} rx={4} fill="#FF8FAB" />
    </G>
    <Flower cx={160} cy={46} r={20} color="#FF8FAB" />
    <Flower cx={120} cy={34} r={12} color="#FFC21A" center="#FF4D2E" />
    <Flower cx={204} cy={30} r={14} color="#B49BFF" />
    <Flower cx={160} cy={250} r={14} color="#FFC21A" center="#FF4D2E" />
    <Circle cx={36} cy={88} r={6} fill="#FF7A1A" />
    <Circle cx={292} cy={84} r={7} fill="#18A957" />
  </Svg>
);

/** A shelf with a single potted bloom: an empty library waiting to grow. */
export const EmptyShelfIllustration = ({ size = 220 }: IllustrationProps): ReactElement => (
  <Svg width={size} height={size * 0.78} viewBox="0 0 260 204" accessibilityRole="image" accessibilityLabel="An empty shelf with one potted flower">
    <Circle cx={130} cy={104} r={92} fill="#FFFFFF" opacity={0.5} />
    <Rect x={30} y={150} width={200} height={12} rx={6} fill={ink} />
    <Rect x={48} y={162} width={10} height={26} rx={4} fill={ink} />
    <Rect x={202} y={162} width={10} height={26} rx={4} fill={ink} />
    <Rect x={58} y={94} width={22} height={56} rx={4} fill="#FF4D2E" />
    <Rect x={84} y={106} width={18} height={44} rx={4} fill="#FFC21A" />
    <Rect x={106} y={100} width={16} height={50} rx={4} fill="#B49BFF" transform="rotate(8 114 150)" />
    <Path d="M160 150 L196 150 L192 118 L164 118 Z" fill="#FF7A1A" />
    <Line x1={178} y1={118} x2={178} y2={82} stroke="#18A957" strokeWidth={4} />
    <Leaf x={178} y={104} size={24} angle={-48} />
    <Leaf x={178} y={98} size={20} angle={46} color="#0E8443" />
    <Flower cx={178} cy={70} r={20} color="#FF8FAB" />
    <Circle cx={44} cy={56} r={5} fill="#FFC21A" />
    <Circle cx={222} cy={60} r={6} fill="#FF8FAB" />
  </Svg>
);

/** A cassette with flowers in the reels: an empty playlist. */
export const CassetteIllustration = ({ size = 220 }: IllustrationProps): ReactElement => (
  <Svg width={size} height={size * 0.78} viewBox="0 0 260 204" accessibilityRole="image" accessibilityLabel="A cassette tape with flowers in its reels">
    <Circle cx={130} cy={104} r={92} fill="#FFFFFF" opacity={0.5} />
    <Rect x={36} y={52} width={188} height={118} rx={14} fill={ink} />
    <Rect x={52} y={66} width={156} height={64} rx={10} fill="#FFC21A" />
    <Rect x={52} y={66} width={156} height={18} rx={9} fill="#FF7A1A" />
    <Flower cx={96} cy={108} r={16} color="#FF8FAB" center={ink} petals={8} />
    <Flower cx={164} cy={108} r={16} color="#FFFFFF" center={ink} petals={8} rotate={20} />
    <Path d="M86 170 L96 146 L164 146 L174 170 Z" fill="#3A2E44" />
    <Leaf x={226} y={60} size={28} angle={30} />
    <Flower cx={226} cy={40} r={16} color="#FF4D2E" center="#FFC21A" />
  </Svg>
);

/** An envelope with a flower ticket coming out: join with a code. */
export const InviteIllustration = ({ size = 220 }: IllustrationProps): ReactElement => (
  <Svg width={size} height={size * 0.78} viewBox="0 0 260 204" accessibilityRole="image" accessibilityLabel="An envelope with a flower ticket coming out of it">
    <Circle cx={130} cy={104} r={92} fill="#FFFFFF" opacity={0.5} />
    <G transform="rotate(-8 130 70)">
      <Rect x={72} y={30} width={116} height={82} rx={10} fill={cream} />
      <Rect x={84} y={46} width={60} height={10} rx={5} fill="#FF4D2E" />
      <Rect x={84} y={64} width={92} height={8} rx={4} fill="#FFC21A" />
      <Rect x={84} y={80} width={48} height={8} rx={4} fill="#FF8FAB" />
      <Flower cx={170} cy={52} r={12} color="#B49BFF" />
    </G>
    <Path d="M40 84 L130 140 L220 84 L220 176 Q220 186 210 186 L50 186 Q40 186 40 176 Z" fill="#FF7A1A" />
    <Path d="M40 186 L120 126 L140 126 L220 186 Z" fill="#FF4D2E" />
    <Flower cx={46} cy={64} r={14} color="#FF8FAB" />
    <Circle cx={226} cy={52} r={6} fill="#18A957" />
  </Svg>
);

/** A bouquet tied with a ribbon: onboarding is done. */
export const BouquetIllustration = ({ size = 240 }: IllustrationProps): ReactElement => (
  <Svg width={size} height={size} viewBox="0 0 260 260" accessibilityRole="image" accessibilityLabel="A bouquet of flowers tied with a ribbon">
    <Circle cx={130} cy={126} r={110} fill="#FFFFFF" opacity={0.4} />
    {[-24, -10, 6, 20].map((angle) => (
      <Line key={angle} x1={130} y1={226} x2={130 + angle * 2.4} y2={110} stroke="#18A957" strokeWidth={5} strokeLinecap="round" />
    ))}
    <Leaf x={104} y={168} size={42} angle={-40} />
    <Leaf x={156} y={168} size={42} angle={40} color="#0E8443" />
    <Flower cx={78} cy={104} r={30} color="#FF8FAB" />
    <Flower cx={178} cy={100} r={32} color="#FFC21A" center="#FF4D2E" petals={7} />
    <Flower cx={128} cy={72} r={36} color="#FF4D2E" center="#FFC21A" petals={8} rotate={10} />
    <Flower cx={124} cy={132} r={22} color="#B49BFF" />
    <Path d="M108 196 L152 196 L146 232 L114 232 Z" fill="#FF7A1A" />
    <Path d="M108 204 Q90 220 96 236 L118 210 Z M152 204 Q170 220 164 236 L142 210 Z" fill="#FF4D2E" />
    <Circle cx={40} cy={60} r={6} fill="#FF7A1A" />
    <Circle cx={222} cy={52} r={7} fill="#FF8FAB" />
    <Circle cx={226} cy={190} r={5} fill="#FFC21A" />
  </Svg>
);
