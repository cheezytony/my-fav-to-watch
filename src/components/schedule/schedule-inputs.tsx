import { type ReactElement, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import type { FieldInputProps } from '@/components/form';
import { AppText } from '@/components/ui/app-text';
import { Chip } from '@/components/ui/chip';
import { Skeleton } from '@/components/ui/skeleton';
import { addDays, formatTime, sameDay } from '@/features/schedule/calendar';
import { useSeasonEpisodes, useShowSeasons } from '@/hooks/api/use-schedule';
import { COLORS, SPACING } from '@/theme';
import { Stepper } from './stepper';

/** Start times move in quarter hours. */
const TIME_STEP = 15;

const dayLabel = (date: Date): string => {
  const today = new Date();

  if (sameDay(date, today)) {
    return 'Today';
  }

  if (sameDay(date, addDays(today, 1))) {
    return 'Tomorrow';
  }

  return date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
};

/** A start time as an ISO string: a day and a quarter-hour time, each with steps either side. */
export const WhenInput = ({ value, onChange, disabled }: FieldInputProps<string>): ReactElement => {
  const date = value ? new Date(value) : new Date();
  const set = (next: Date): void => onChange?.(next.toISOString());

  return (
    <View style={styles.stack}>
      <Stepper label={dayLabel(date)} unit="day" disabled={disabled} onStep={(step) => set(addDays(date, step))} />
      <Stepper
        label={formatTime(date)}
        unit={`${TIME_STEP} minutes`}
        disabled={disabled}
        onStep={(step) => set(new Date(date.getTime() + step * TIME_STEP * 60_000))}
      />
    </View>
  );
};

/** "2x5" → season 2, episode 5. */
export const parseEpisode = (value: string | undefined): { season: number; episode: number } => {
  const [season, episode] = (value ?? '1x1').split('x').map(Number);

  return { season: season || 1, episode: episode || 1 };
};

type EpisodeInputProps = FieldInputProps<string> & { itemId: string };

/** A season, then an episode of it, as "season x episode". Shows the episode's name and length. */
export const EpisodeInput = ({ value, onChange, itemId, disabled }: EpisodeInputProps): ReactElement => {
  const picked = parseEpisode(value);
  const seasons = useShowSeasons(itemId);
  const episodes = useSeasonEpisodes(itemId, picked.season);
  const rows = episodes.data?.data ?? [];
  const chosen = rows.find((row) => row.episode === picked.episode);
  const firstSeason = seasons.data?.data[0]?.season;

  // A show whose first season isn't 1 starts at its first season.
  useEffect(() => {
    if (firstSeason && !seasons.data?.data.some((season) => season.season === picked.season)) {
      onChange?.(`${firstSeason}x1`);
    }
  }, [firstSeason, onChange, picked.season, seasons.data]);

  if (seasons.isLoading) {
    return <Skeleton width="100%" height={36} />;
  }

  if (seasons.isError) {
    return (
      <AppText variant="body" color={COLORS.text.accent}>
        {seasons.error.message}
      </AppText>
    );
  }

  return (
    <View style={styles.stack}>
      <View style={styles.chips} accessibilityLabel="Season">
        {(seasons.data?.data ?? []).map((season) => (
          <Chip
            key={season.season}
            label={`Season ${season.season}`}
            selected={season.season === picked.season}
            onPress={disabled ? undefined : () => onChange?.(`${season.season}x1`)}
          />
        ))}
      </View>
      {episodes.isLoading ? <Skeleton width="100%" height={36} /> : null}
      <View style={styles.chips} accessibilityLabel="Episode">
        {rows.map((row) => (
          <Chip
            key={row.episode}
            label={`E${row.episode}`}
            selected={row.episode === picked.episode}
            onPress={disabled ? undefined : () => onChange?.(`${picked.season}x${row.episode}`)}
          />
        ))}
      </View>
      {chosen ? (
        <AppText variant="caption" color={COLORS.text.secondary}>
          {`${chosen.title} · ${chosen.minutes} min${chosen.airDate && chosen.airDate > new Date().toISOString().slice(0, 10) ? ' · not out yet' : ''}`}
        </AppText>
      ) : null}
    </View>
  );
};

type CountInputProps = FieldInputProps<number> & { min: number; max: number; noun: (count: number) => string };

/** A small whole number with steps either side. */
export const CountInput = ({ value = 1, onChange, min, max, noun, disabled }: CountInputProps): ReactElement => (
  <Stepper
    label={noun(value)}
    unit="step"
    disabled={disabled}
    canGoBack={value > min}
    canGoOn={value < max}
    onStep={(step) => onChange?.(Math.min(max, Math.max(min, value + step)))}
  />
);

const styles = StyleSheet.create({
  stack: { gap: SPACING.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs },
});
