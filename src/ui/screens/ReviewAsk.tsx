import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing } from '../../theme';
import { Button } from '../components/Button';
import { COPY } from '../../feedback/config';

export interface ReviewAskProps {
  gamesCompleted: number;
  /** Yes: Apple's own review sheet, never the store page. */
  onYes: () => void;
  /** Not really: the private feedback form, never a store. */
  onNo: () => void;
}

/**
 * "Enjoying the game?", iOS only, before Apple's review sheet. Both answers
 * are treated alike for asking again: no stars, no gating to the store.
 */
export function ReviewAsk({ gamesCompleted, onYes, onNo }: ReviewAskProps) {
  const entry = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(entry, {
      toValue: 1,
      duration: 360,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [entry]);

  return (
    <View style={styles.backdrop}>
      <Animated.View
        accessibilityViewIsModal
        style={[
          styles.card,
          {
            opacity: entry,
            transform: [{ translateY: entry.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }],
          },
        ]}
      >
        <Text style={styles.title} accessibilityRole="header">{COPY.askTitle}</Text>
        <Text style={styles.line}>{COPY.askLine.replace('{games}', String(gamesCompleted))}</Text>
        <View style={styles.actions}>
          <Button label={COPY.askYes} variant="primary" onPress={onYes} />
          <Button label={COPY.askNo} variant="ghost" onPress={onNo} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(5, 10, 18, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    padding: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: colors.surfaceSolid,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    gap: spacing.lg,
  },
  title: {
    color: colors.text,
    fontFamily: fonts.display,
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  line: {
    color: colors.textMuted,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  actions: { gap: spacing.sm, marginTop: spacing.xs },
});
