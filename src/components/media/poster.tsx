import { type ReactElement, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Flower } from '@/components/illustrations/flower';
import { AppText } from '@/components/ui/app-text';
import { COLORS, SIZES, SPACING } from '@/theme';
import type { MediaItem } from '@/types';
import { badgeMeta } from './kind-meta';

type PosterProps = {
  item: Pick<MediaItem, 'id' | 'kind' | 'anime' | 'title' | 'palette' | 'motif' | 'imageUrl'>;
  width: number;
  showTitle?: boolean;
  /** Floats a small type badge (Movie, Show, Album, Track) off the bottom edge of the art. */
  badge?: boolean;
};

/** How far the badge hangs below the art; the poster keeps that much room under it. */
const BADGE_OVERHANG = 9;

const Motif = ({ motif, a, b }: { motif: number; a: string; b: string }): ReactElement => {
  switch (motif) {
    case 0:
      return (
        <G>
          <Circle cx={50} cy={46} r={22} fill={b} />
          <Path d="M0 100 Q30 70 60 92 T120 84 L120 150 L0 150 Z" fill={b} opacity={0.55} />
        </G>
      );
    case 1:
      return (
        <G>
          {[44, 34, 24, 14].map((r, i) => (
            <Circle key={r} cx={50} cy={62} r={r} fill={i % 2 === 0 ? b : a} opacity={0.9} />
          ))}
        </G>
      );
    case 2:
      return (
        <G>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Rect key={i} x={-40 + i * 34} y={-20} width={14} height={200} fill={b} opacity={0.5} transform="rotate(28 50 70)" />
          ))}
        </G>
      );
    case 3:
      return <Flower cx={52} cy={60} r={36} color={b} center={a} petals={7} opacity={0.95} />;
    case 4:
      return (
        <G>
          {Array.from({ length: 30 }, (_, i) => (
            <Circle key={i} cx={10 + (i % 5) * 20} cy={12 + Math.floor(i / 5) * 20} r={5} fill={b} opacity={0.65} />
          ))}
        </G>
      );
    default:
      return (
        <G>
          {[0, 1, 2].map((i) => (
            <Path key={i} d={`M-10 ${50 + i * 22} Q25 ${30 + i * 22} 50 ${50 + i * 22} T110 ${50 + i * 22}`} stroke={b} strokeWidth={9} fill="none" opacity={0.75} />
          ))}
        </G>
      );
  }
};

/** Real poster or cover art when the catalog has one, over generated art that shows while it loads or if it fails. */
const PosterArt = ({ item, width, showTitle = true }: PosterProps): ReactElement => {
  const isSquare = item.kind === 'album' || item.kind === 'track';
  const height = isSquare ? width : width * SIZES.poster.ratio;
  const [a, b] = item.palette;
  const gid = `pg${item.id.replace(/[^a-zA-Z0-9]/g, '')}${Math.round(width)}`;
  const [imageState, setImageState] = useState<'loading' | 'shown' | 'failed'>('loading');
  const showImage = Boolean(item.imageUrl) && imageState !== 'failed';

  return (
    <View style={[styles.frame, { width, height, borderRadius: width > 90 ? SIZES.radius.md : SIZES.radius.sm }]}>
      <Svg width={width} height={height} viewBox={isSquare ? '0 0 100 100' : '0 0 100 145'} preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={a} />
            <Stop offset="1" stopColor={a} stopOpacity={0.75} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={100} height={150} fill={`url(#${gid})`} />
        <Motif motif={item.motif} a={a} b={b} />
      </Svg>
      {showImage ? (
        <Image
          source={{ uri: item.imageUrl }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
          onLoad={() => setImageState('shown')}
          onError={() => setImageState('failed')}
        />
      ) : null}
      {showTitle && width >= 80 && imageState !== 'shown' ? (
        <View style={styles.caption}>
          <AppText variant="overline" color={COLORS.text.onColor} numberOfLines={2} style={styles.captionText}>
            {item.title}
          </AppText>
        </View>
      ) : null}
    </View>
  );
};

export const Poster = ({ badge = false, ...props }: PosterProps): ReactElement => {
  if (!badge) {
    return <PosterArt {...props} />;
  }

  // Anime films and shows say Anime, the category people look for them by.
  const meta = badgeMeta(props.item);

  return (
    <View style={styles.badged}>
      <PosterArt {...props} />
      <View style={[styles.badge, { backgroundColor: meta.color }]} accessibilityLabel={meta.label}>
        <AppText variant="overline" color={COLORS.kind.onKind} style={styles.badgeText} numberOfLines={1}>
          {meta.label}
        </AppText>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  badged: { paddingBottom: BADGE_OVERHANG, alignItems: 'center' },
  badge: {
    position: 'absolute',
    bottom: 0,
    height: 18,
    paddingHorizontal: 7,
    borderRadius: SIZES.radius.pill,
    borderWidth: 1.5,
    borderColor: COLORS.bg.base,
    justifyContent: 'center',
  },
  badgeText: { fontSize: 10, lineHeight: 13 },
  frame: {
    overflow: 'hidden',
    backgroundColor: COLORS.bg.chip,
  },
  caption: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: SPACING.sm,
    backgroundColor: 'rgba(29, 20, 36, 0.45)',
  },
  captionText: {
    textTransform: 'none',
  },
});
