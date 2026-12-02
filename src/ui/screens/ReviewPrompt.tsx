import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, spacing } from '../../theme';
import { Button } from '../components/Button';
import { COPY, FEEDBACK, storeReady } from '../../feedback/config';
import { looksLikeEmail } from '../../feedback/reviewPrompt';
import type { FeedbackInput } from '../../feedback';

export interface ReviewPromptProps {
  /** On the website there is no one store, so "Yes" offers both. */
  web: boolean;
  /** Sent with feedback: how far the player has got. */
  levelReached: number;
  onYes: () => void;
  onNotNow: () => void;
  /** Opens a store's review page (web: the button they chose). */
  onOpenStore: (which: 'ios' | 'android') => void;
  onFeedbackSent: () => void;
  /** Sends one piece of feedback; rejects if it did not arrive. */
  sendFeedback: (input: FeedbackInput) => Promise<void>;
  /** Closes the prompt, whatever stage it is at. */
  onClose: () => void;
}

type Stage = 'ask' | 'stores' | 'feedback' | 'thanks';

/**
 * "Do you like Border Hopper?" Yes goes to the store to rate it; No asks what
 * could be better and sends that to us instead; Not now asks again later.
 * Every word is in src/feedback/config.ts.
 */
export function ReviewPrompt({
  web, levelReached, onYes, onNotNow, onOpenStore, onFeedbackSent, sendFeedback, onClose,
}: ReviewPromptProps) {
  const insets = useSafeAreaInsets();
  const entry = useRef(new Animated.Value(0)).current;
  const [stage, setStage] = useState<Stage>('ask');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    Animated.timing(entry, {
      toValue: 1,
      duration: 360,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [entry]);

  const yes = () => {
    onYes();
    if (web) setStage('stores');
    else onClose();
  };

  const submit = async () => {
    if (sending) return;
    if (!message.trim()) {
      setError(COPY.messageRequired);
      return;
    }
    if (email.trim() && !looksLikeEmail(email.trim())) {
      setError(COPY.emailInvalid);
      return;
    }
    setError(null);
    setSending(true);
    try {
      await sendFeedback({ message, email, levelReached });
      onFeedbackSent();
      setStage('thanks');
    } catch (failure) {
      console.warn('Feedback:', (failure as { message?: string } | null)?.message ?? failure);
      // Their text stays in the boxes for another go.
      setError(globalThis.navigator?.onLine === false ? COPY.offline : COPY.sendFailed);
    } finally {
      setSending(false);
    }
  };

  // The form sits high on the screen, clear of the phone's keyboard: the app
  // does not scroll the page up to a focused box.
  const writing = stage === 'feedback';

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
          {stage === 'ask' ? (
            <>
              <Text style={styles.title} accessibilityRole="header">{COPY.askTitle}</Text>
              <Text style={styles.line}>{COPY.askLine}</Text>
              <View style={styles.actions}>
                <Button label={COPY.yes} variant="primary" onPress={yes} />
                <Button label={COPY.no} onPress={() => setStage('feedback')} />
                <Button label={COPY.notNow} variant="ghost" onPress={onNotNow} />
              </View>
            </>
          ) : stage === 'stores' ? (
            <>
              <Text style={styles.title} accessibilityRole="header">{COPY.storesTitle}</Text>
              <Text style={styles.line}>{COPY.storesLine}</Text>
              <View style={styles.actions}>
                {storeReady.ios ? <Button label={COPY.appStore} variant="primary" onPress={() => onOpenStore('ios')} /> : null}
                {storeReady.android ? (
                  <Button label={COPY.googlePlay} variant="primary" onPress={() => onOpenStore('android')} />
                ) : null}
                <Button label={COPY.close} variant="ghost" onPress={onClose} />
              </View>
            </>
          ) : stage === 'feedback' ? (
            <>
              <Text style={styles.title} accessibilityRole="header">{COPY.feedbackTitle}</Text>
              <Text style={styles.line}>{COPY.feedbackLine}</Text>
              <View>
                <TextInput
                  accessibilityLabel="Your feedback"
                  value={message}
                  onChangeText={(text) => {
                    setMessage(text);
                    if (error) setError(null);
                  }}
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
              <TextInput
                accessibilityLabel="Your email, optional"
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  if (error) setError(null);
                }}
                placeholder={COPY.emailPlaceholder}
                placeholderTextColor={colors.textFaint}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                maxLength={FEEDBACK.emailMaxLength}
                editable={!sending}
                style={styles.input}
              />
              {error ? (
                <Text style={styles.error} accessibilityLiveRegion="polite">
                  {error}
                </Text>
              ) : null}
              <View style={styles.actions}>
                <Button
                  label={sending ? COPY.sending : COPY.submit}
                  variant="primary"
                  disabled={sending}
                  onPress={() => void submit()}
                />
                <Button label={COPY.cancel} variant="ghost" disabled={sending} onPress={onClose} />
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
  error: { color: colors.danger, fontFamily: fonts.body, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  actions: { gap: spacing.sm, marginTop: spacing.xs },
});
