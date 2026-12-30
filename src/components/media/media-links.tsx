import { ExternalLink, Globe, Search } from 'lucide-react-native';
import { type ReactElement, useState } from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { countryName, type ListenLink, type WatchLinks, WATCH_OFFER_KINDS, type WatchOfferKind, type WatchProvider } from '@/api/links-api';
import { FadeIn } from '@/components/motion/fade-in';
import { Presence } from '@/components/motion/presence';
import { ChipRowSkeleton } from '@/components/skeletons';
import { AppText } from '@/components/ui/app-text';
import { Chip } from '@/components/ui/chip';
import { PressableScale } from '@/components/ui/pressable-scale';
import { useSheets } from '@/context/sheet-context';
import { openLink } from '@/features/media/open-link';
import { orderRegions } from '@/features/media/region-order';
import { useMediaLinks, useSetWatchRegion, useWatchRegion } from '@/hooks/api/use-media-links';
import { COLORS, MOTION, SIZES, SPACING } from '@/theme';
import type { MediaItem } from '@/types';

const OFFER_LABELS: Record<WatchOfferKind, string> = {
  stream: 'Stream',
  free: 'Free',
  rent: 'Rent',
  buy: 'Buy',
};

type LinkPillProps = {
  label: string;
  accessibilityLabel: string;
  url: string;
  leading: ReactElement;
  searchOnly?: boolean;
};

const LinkPill = ({ label, accessibilityLabel, url, leading, searchOnly = false }: LinkPillProps): ReactElement => {
  const { notify } = useSheets();

  return (
    <PressableScale
      pressScale={MOTION.press.scale.card}
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel}
      style={styles.pill}
      onPress={() => {
        openLink(url).catch(() => notify({ title: `Couldn’t open ${label}`, tone: 'error' }));
      }}
    >
      {leading}
      <AppText variant="label">{label}</AppText>
      {searchOnly ? <Search size={14} color={COLORS.text.muted} /> : <ExternalLink size={14} color={COLORS.text.muted} />}
    </PressableScale>
  );
};

const ListenSection = ({ item, links }: { item: MediaItem; links: ListenLink[] }): ReactElement => (
  <View style={styles.section}>
    <AppText variant="subheading" accessibilityRole="header">
      Listen on
    </AppText>
    <View style={styles.wrap}>
      {links.map((link) => (
        <LinkPill
          key={link.service}
          label={link.label}
          url={link.url}
          searchOnly={!link.exact}
          accessibilityLabel={link.exact ? `Play ${item.title} on ${link.label}` : `Search ${link.label} for ${item.title}`}
          leading={<View style={[styles.dot, { backgroundColor: COLORS.service[link.service] ?? COLORS.action.active }]} />}
        />
      ))}
    </View>
    {links.some((link) => !link.exact) ? (
      <AppText variant="caption" color={COLORS.text.muted}>
        The search icon means we couldn’t find the exact one there, so it opens a search.
      </AppText>
    ) : null}
  </View>
);

const ProviderLogo = ({ provider }: { provider: WatchProvider }): ReactElement =>
  provider.logoUrl ? (
    <Image source={{ uri: provider.logoUrl }} style={styles.logo} accessibilityIgnoresInvertColors />
  ) : (
    <View style={[styles.logo, styles.logoFallback]}>
      <AppText variant="overline" color={COLORS.text.inverse}>
        {provider.name.slice(0, 1)}
      </AppText>
    </View>
  );

type WatchSectionProps = { item: MediaItem; links: WatchLinks; onRegion: (code: string) => void };

const WatchSection = ({ item, links, onRegion }: WatchSectionProps): ReactElement => {
  const [picking, setPicking] = useState(false);
  const place = countryName(links.region);
  const groups = WATCH_OFFER_KINDS.filter((kind) => links.offers[kind].length > 0);
  const elsewhere = links.regions.filter((code) => code !== links.region).length;

  return (
    <View style={styles.section}>
      <View style={styles.headRow}>
        <AppText variant="subheading" accessibilityRole="header" style={styles.flex}>
          Where to watch
        </AppText>
        <PressableScale accessibilityRole="button" accessibilityLabel={`Showing ${place}. Change country`} style={styles.region} onPress={() => setPicking((open) => !open)}>
          <Globe size={14} color={COLORS.text.secondary} />
          <AppText variant="label" color={COLORS.text.secondary}>
            {place}
          </AppText>
        </PressableScale>
      </View>
      <Presence show={picking} gap={SPACING.sm}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.regions}>
          {orderRegions(links.regions.includes(links.region) ? links.regions : [links.region, ...links.regions], links.region).map((code) => (
            <Chip
              key={code}
              label={countryName(code)}
              selected={code === links.region}
              onPress={() => {
                setPicking(false);
                onRegion(code);
              }}
            />
          ))}
        </ScrollView>
      </Presence>
      {groups.length ? (
        groups.map((kind) => (
          <View key={kind} style={styles.group}>
            <AppText variant="overline" color={COLORS.text.muted}>
              {OFFER_LABELS[kind].toUpperCase()}
            </AppText>
            <View style={styles.wrap}>
              {links.offers[kind].map((provider) => (
                <LinkPill
                  key={provider.id}
                  label={provider.name}
                  url={provider.url}
                  accessibilityLabel={`${OFFER_LABELS[kind]} ${item.title} on ${provider.name}`}
                  leading={<ProviderLogo provider={provider} />}
                />
              ))}
            </View>
          </View>
        ))
      ) : (
        <AppText variant="body" color={COLORS.text.secondary}>
          {elsewhere
            ? `Not listed to stream, rent or buy in ${place} yet. It is listed in ${elsewhere} other ${elsewhere === 1 ? 'country' : 'countries'}.`
            : `Not listed to stream, rent or buy anywhere yet.`}
        </AppText>
      )}
      <AppText variant="caption" color={COLORS.text.muted}>
        Streaming data from JustWatch.
      </AppText>
    </View>
  );
};

/** Music apps for an album or track; streaming services, rentals and shops for a film or show. */
export const MediaLinksSection = ({ item }: { item: MediaItem }): ReactElement | null => {
  const saved = useWatchRegion();
  const setRegion = useSetWatchRegion();
  const isScreen = item.kind === 'movie' || item.kind === 'show';
  const region = isScreen ? (saved.data ?? undefined) : undefined;
  const links = useMediaLinks(saved.isLoading ? undefined : item, region);

  if (saved.isLoading || links.isLoading) {
    return <ChipRowSkeleton label={isScreen ? 'Looking up where to watch' : 'Finding it in your music apps'} />;
  }

  const data = links.data?.links;

  if (links.isError || !data) {
    return (
      <AppText variant="caption" color={COLORS.text.muted}>
        {isScreen ? 'Couldn’t load where to watch right now.' : 'Couldn’t load music app links right now.'}
      </AppText>
    );
  }

  if (data.type === 'listen' && !data.links.length) {
    return null;
  }

  return (
    <FadeIn>
      {data.type === 'listen' ? <ListenSection item={item} links={data.links} /> : <WatchSection item={item} links={data} onRegion={(code) => setRegion.mutate(code)} />}
    </FadeIn>
  );
};

const styles = StyleSheet.create({
  section: { gap: SPACING.sm },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  flex: { flex: 1 },
  group: { gap: SPACING.xs },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  regions: { gap: SPACING.sm, paddingVertical: SPACING.xxs },
  region: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    minHeight: SIZES.control.sm,
    paddingHorizontal: SPACING.md,
    borderRadius: SIZES.radius.pill,
    backgroundColor: COLORS.bg.chip,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: SIZES.control.sm,
    paddingHorizontal: SPACING.md,
    borderRadius: SIZES.radius.pill,
    backgroundColor: COLORS.bg.control,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
  },
  dot: { width: 12, height: 12, borderRadius: 6 },
  logo: { width: 22, height: 22, borderRadius: 6 },
  logoFallback: { backgroundColor: COLORS.action.active, alignItems: 'center', justifyContent: 'center' },
});
