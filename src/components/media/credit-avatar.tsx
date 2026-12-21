import { type ReactElement, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { coverStyle } from '@/api/cover-style';
import { AppText } from '@/components/ui/app-text';
import { initials } from '@/features/browse/credits';
import { COLORS } from '@/theme';

type CreditAvatarProps = { id: string; name: string; size: number; imageUrl?: string };

/** A person's or artist's photo, or their initials on colours drawn from their id when there is none or it won't load. */
export const CreditAvatar = ({ id, name, size, imageUrl }: CreditAvatarProps): ReactElement => {
  const { palette } = coverStyle(id);
  const round = { width: size, height: size, borderRadius: size / 2 };
  // A photo that fails to load falls back to the initials rather than an empty circle.
  const [failed, setFailed] = useState(false);

  return imageUrl && !failed ? (
    <Image source={{ uri: imageUrl }} style={[round, styles.photo]} accessibilityIgnoresInvertColors onError={() => setFailed(true)} />
  ) : (
    <View style={[round, styles.initials, { backgroundColor: palette[0] }]}>
      <AppText variant={size >= 72 ? 'heading' : 'label'} color={COLORS.text.inverse}>
        {initials(name)}
      </AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  photo: { backgroundColor: COLORS.bg.chip },
  initials: { alignItems: 'center', justifyContent: 'center' },
});
