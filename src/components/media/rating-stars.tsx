import { Star } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS, PALETTE, MOTION } from '@/theme';
import { PressableScale } from '@/components/ui/pressable-scale';

type RatingStarsProps = {
  value: number;
  size?: number;
  onChange?: (value: number) => void;
};

export const RatingStars = ({ value, size = 14, onChange }: RatingStarsProps): ReactElement => (
  <View style={styles.row} accessibilityRole={onChange ? 'adjustable' : 'text'} accessibilityLabel={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((star) => {
      const filled = star <= value;
      const icon = <Star size={size} color={filled ? PALETTE.yellow : COLORS.text.muted} fill={filled ? PALETTE.yellow : 'transparent'} />;

      return onChange ? (
        <PressableScale pressScale={MOTION.press.scale.icon} key={star} hitSlop={4} accessibilityLabel={`${star} stars`} onPress={() => onChange(star === value ? 0 : star)} style={styles.touch}>
          {icon}
        </PressableScale>
      ) : (
        <View key={star}>{icon}</View>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  touch: { padding: 4 },
});
