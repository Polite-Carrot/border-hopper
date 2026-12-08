import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, spacing } from '../../theme';
import { Button } from '../components/Button';
import { COPY, FEEDBACK } from '../../feedback/config';
import type { FeedbackInput } from '../../feedback';

export type FeedbackFrom = 'settings' | 'not-really';

export interface FeedbackFormProps {
  /** Where it was opened: Settings, or "Not really" on iOS's "Enjoying the game?". */
  from: FeedbackFrom;
  /** Sent with feedback: how far the player has got. */
  levelReached: number;
  /**
   * Sends one piece of feedback, retrying by itself; resolves once it has
   * arrived (true) or been left to send later (false).
   */
  sendFeedback: (input: FeedbackInput) => Promise<boolean>;
  onSent: (sent: { length: number }) => void;
  /** Closed before sending. */
  onCancel: () => void;
  /** Closes the form, whatever stage it is at. */
  onClose: () => void;
}

type Stage = 'write' | 'thanks';

/**
 * Feedback, opened from Settings or from "Not really": one box, Send, then
 * thanks. Every word is in src/feedback/config.ts.
 */
export function FeedbackForm({ from, levelReached, sendFeedback, onSent, onCancel, onClose }: FeedbackFormProps) {
  const insets = useSafeAreaInsets();
  const entry = useRef(new Animated.Value(0)).current;
  const [stage, setStage] = useState<Stage>('write');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    Animated.timing(entry, {
      toValue: 1,
      duration: 360,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [entry]);

  const hasMessage = message.trim().length > 0;

  /**
   * Thanks as soon as the message arrives, or after FEEDBACK.thanksWithinMs
   * whatever happens. Never an error: a message that has not arrived by then
   * carries on being sent in the background, and at later launches.
   */
  const submit = async () => {
    if (sending || !hasMessage) return;
    setSending(true);
    const sent = sendFeedback({ message, levelReached }).catch(() => false);
    await Promise.race([sent, new Promise((resolve) => setTimeout(resolve, FEEDBACK.thanksWithinMs))]);
    onSent({ length: message.trim().length });
    setMessage('');
    setStage('thanks');
    setSending(false);
  };

  // The form sits high on the screen, clear of the phone's keyboard: the app
  // does not scroll the page up to a focused box.
  const writing = stage === 'write';

  return (
    <View style={styles.backdrop}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scroll,
          writing ? styles.top : styles.centre,
          { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl },
        ]}
      >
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
          {stage === 'write' ? (
            <>
              <Text style={styles.title} accessibilityRole="header">
                {from === 'not-really' ? COPY.notReallyTitle : COPY.feedbackTitle}
              </Text>
              <Text style={styles.line}>{from === 'not-really' ? COPY.notReallyLine : COPY.feedbackLine}</Text>
              <View>
                <TextInput
                  accessibilityLabel="Your feedback"
                  value={message}
                  onChangeText={setMessage}
                  placeholder={COPY.messagePlaceholder}
                  placeholderTextColor={colors.textFaint}
                  multiline
                  maxLength={FEEDBACK.maxLength}
                  autoFocus
                  editable={!sending}
                  style={[styles.input, styles.message]}
                  textAlignVertical="top"
                />
                <Text style={styles.count}>
                  {message.length}/{FEEDBACK.maxLength}
                </Text>
              </View>
              <View style={styles.actions}>
                <Button
                  label={sending ? COPY.sending : COPY.submit}
                  variant="primary"
                  disabled={sending || !hasMessage}
                  onPress={() => void submit()}
                />
                <Button
                  label={COPY.cancel}
                  variant="ghost"
                  disabled={sending}
                  onPress={() => {
                    onCancel();
                    onClose();
                  }}
                />
              </View>
            </>
          ) : (
            <>
              <Text style={styles.title} accessibilityRole="header">{COPY.thanksTitle}</Text>
              <Text style={styles.line}>{COPY.thanksLine}</Text>
              <View style={styles.actions}>
                <Button label={COPY.done} variant="primary" onPress={onClose} />
              </View>
            </>
          )}
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(5, 10, 18, 0.9)',
  },
  scroll: { flexGrow: 1, alignItems: 'center', paddingHorizontal: spacing.xl },
  centre: { justifyContent: 'center' },
  top: { justifyContent: 'flex-start' },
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
  input: {
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 15,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.background,
  },
  message: { minHeight: 120, maxHeight: 220 },
  count: { color: colors.textFaint, fontSize: 11, textAlign: 'right', marginTop: 4, fontVariant: ['tabular-nums'] },
  actions: { gap: spacing.sm, marginTop: spacing.xs },
});
