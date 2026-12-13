import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import {
  type ComponentProps,
  type ComponentRef,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { DictationBar } from '@/components/dictation/DictationBar';
import { MicButton } from '@/components/dictation/MicButton';
import { ProposalCard } from '@/components/ProposalCard';
import { useTabBarSpace } from '@/components/tabBar';
import { colors, radius, spacing } from '@/components/theme';
import { ScreenGradient } from '@/components/ScreenGradient';
import { useMe } from '@/hooks/queries';
import { type AssistantItem, type ChatItem, useChat } from '@/hooks/useChat';
import { useDictation } from '@/hooks/useDictation';

const EXAMPLES: { text: string; icon: ComponentProps<typeof Ionicons>['name'] }[] = [
  { text: 'Kawa 17 zł i bilet 4,40 zł', icon: 'receipt-outline' },
  { text: 'Na co wydaję najwięcej?', icon: 'pie-chart-outline' },
  { text: 'Jak stoją moje budżety?', icon: 'wallet-outline' },
  { text: 'Porównaj wydatki z poprzednim miesiącem', icon: 'swap-horizontal-outline' },
];

function withBold(text: string) {
  return text.split(/\*\*([^*]+)\*\*/g).map((part, i) =>
    i % 2 ? (
      <Text key={i} style={{ fontWeight: '700' }}>
        {part}
      </Text>
    ) : (
      part.replace(/\*\*/g, '')
    ),
  );
}

function Avatar({ size = 26 }: { size?: number }) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Ionicons name="sparkles" size={size * 0.5} color={colors.primaryText} />
    </View>
  );
}
const HEADER_OFFSET = 100;

function AssistantBubble({
  item,
  onProposalState,
}: {
  item: AssistantItem;
  onProposalState: ReturnType<typeof useChat>['setProposalState'];
}) {
  return (
    <View style={styles.assistantRow}>
      <Avatar />
      <View style={styles.assistantBody}>
        {item.text ? (
          <View style={[styles.bubble, styles.assistantBubble]}>
            <Text style={styles.assistantText}>{withBold(item.text)}</Text>
          </View>
        ) : null}
        {item.status ? (
          <View style={styles.status}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={styles.statusText}>{item.status}</Text>
          </View>
        ) : null}
        {item.proposals.map(({ proposal, state }) => (
          <ProposalCard
            key={proposal.proposal_id}
            proposal={proposal}
            state={state}
            onStateChange={(next, updated) => onProposalState(proposal.proposal_id, next, updated)}
          />
        ))}
        {item.error ? <Text style={styles.error}>{item.error}</Text> : null}
      </View>
    </View>
  );
}

export default function ChatScreen() {
  const tabSpace = useTabBarSpace();
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setKeyboardOpen(true),
    );
    const hide = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setKeyboardOpen(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const { items, sending, send, setProposalState, reset } = useChat();
  const [draft, setDraft] = useState('');
  const list = useRef<FlatList<ChatItem>>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  const { q } = useLocalSearchParams<{ q?: string }>();
  const name = useMe().data?.display_name?.trim().split(/\s+/)[0];

  const [armed, setArmed] = useState(false);
  const onDictated = useCallback(
    (text: string) => {
      if (sending) setDraft((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
      else void send(text);
    },
    [sending, send],
  );
  const dictation = useDictation(onDictated);
  const { activate, deactivate } = dictation;
  useFocusEffect(
    useCallback(() => {
      activate();
      return deactivate;
    }, [activate, deactivate]),
  );
  const voice = dictation.phase !== 'idle';
  const showSend = !voice && (sending || draft.trim().length > 0);

  const submit = (text: string) => {
    if (!text.trim() || sending) return;
    setDraft('');
    void send(text);
  };

  useEffect(() => {
    if (!q || sending) return;
    router.setParams({ q: undefined });
    void send(q);
  }, [q, sending, send]);

  const renderItem = ({ item }: { item: ChatItem }) =>
    item.role === 'user' ? (
      <View style={[styles.bubble, styles.userBubble]}>
        <Text style={styles.userText}>{item.text}</Text>
      </View>
    ) : (
      <AssistantBubble item={item} onProposalState={setProposalState} />
    );

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? HEADER_OFFSET : 0}
    >
      <ScreenGradient />
      <FlatList
        ref={list}
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Avatar size={64} />
            <Text style={styles.emptyTitle}>
              {name ? `Cześć, ${name}! W czym pomóc?` : 'W czym mogę pomóc?'}
            </Text>
            <Text style={styles.emptyText}>
              Powiedz lub napisz wydatek albo zapytaj o swoje finanse.
            </Text>
            <View style={styles.examples}>
              {EXAMPLES.map((example) => (
                <Pressable
                  key={example.text}
                  accessibilityRole="button"
                  onPress={() => submit(example.text)}
                  style={({ pressed }) => [styles.example, pressed && { opacity: 0.7 }]}
                >
                  <View style={styles.exampleIcon}>
                    <Ionicons name={example.icon} size={18} color={colors.primary} />
                  </View>
                  <Text style={styles.exampleText}>{example.text}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        }
      />
      {dictation.message ? (
        <Pressable onPress={dictation.clearMessage} style={styles.notice}>
          <Ionicons
            name={dictation.message.tone === 'error' ? 'mic-off-outline' : 'mic-outline'}
            size={16}
            color={dictation.message.tone === 'error' ? colors.danger : colors.muted}
          />
          <Text
            style={[
              styles.noticeText,
              dictation.message.tone === 'error' && { color: colors.danger },
            ]}
          >
            {dictation.message.text}
          </Text>
        </Pressable>
      ) : null}
      <View style={[styles.inputRow, { paddingBottom: keyboardOpen ? spacing.sm : tabSpace }]}>
        {!voice && items.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Nowa rozmowa"
            onPress={reset}
            style={styles.iconButton}
          >
            <Ionicons name="refresh" size={22} color={colors.muted} />
          </Pressable>
        ) : null}
        {voice ? (
          <DictationBar
            phase={dictation.phase}
            levels={dictation.levels}
            seconds={dictation.seconds}
            armed={armed}
          />
        ) : (
          <TextInput
            ref={input}
            value={draft}
            onChangeText={(text) => {
              setDraft(text);
              if (dictation.message) dictation.clearMessage();
            }}
            placeholder="Napisz albo przytrzymaj mikrofon…"
            placeholderTextColor={colors.muted}
            multiline
            maxLength={2000}
            style={styles.input}
          />
        )}
        {showSend ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Wyślij"
            onPress={() => submit(draft)}
            disabled={sending || !draft.trim()}
            style={({ pressed }) => [
              styles.send,
              (sending || !draft.trim() || pressed) && { opacity: 0.5 },
            ]}
          >
            {sending ? (
              <ActivityIndicator color={colors.primaryText} />
            ) : (
              <Ionicons name="arrow-up" size={20} color={colors.primaryText} />
            )}
          </Pressable>
        ) : (
          <MicButton
            phase={dictation.phase}
            level={dictation.levels.at(-1) ?? 0}
            armed={armed}
            onStart={() => void dictation.start()}
            onStop={() => void dictation.stop()}
            onCancel={() => void dictation.cancel()}
            onArmedChange={setArmed}
          />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const GLASS = 'rgba(255,255,255,0.72)';
const GLASS_EDGE = 'rgba(255,255,255,0.95)';

const styles = StyleSheet.create({
  list: { padding: spacing.md, gap: spacing.md, flexGrow: 1 },
  bubble: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, maxWidth: '85%' },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: colors.primary,
    borderBottomRightRadius: 6,
    shadowColor: '#111827',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  userText: { color: colors.primaryText, fontSize: 16, lineHeight: 22 },
  assistantRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  assistantBody: { flex: 1, gap: spacing.sm },
  avatar: { backgroundColor: '#374151', alignItems: 'center', justifyContent: 'center' },
  assistantBubble: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    backgroundColor: GLASS,
    borderWidth: 1,
    borderColor: GLASS_EDGE,
    borderTopLeftRadius: 6,
  },
  assistantText: { color: colors.text, fontSize: 16, lineHeight: 22 },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: GLASS,
  },
  statusText: { color: colors.primary, fontSize: 14, fontWeight: '500' },
  error: { color: colors.danger, fontSize: 14 },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.lg,
  },
  emptyTitle: { fontSize: 22, fontWeight: '700', color: colors.text, textAlign: 'center' },
  emptyText: { fontSize: 15, color: colors.muted, lineHeight: 21, textAlign: 'center' },
  examples: { alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.sm },
  example: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    backgroundColor: GLASS,
    borderWidth: 1,
    borderColor: GLASS_EDGE,
  },
  exampleIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  exampleText: { flex: 1, fontSize: 15, color: colors.text, fontWeight: '500' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  iconButton: { padding: 9 },
  input: {
    flex: 1,
    maxHeight: 120,
    backgroundColor: GLASS,
    borderWidth: 1,
    borderColor: GLASS_EDGE,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: 16,
    color: colors.text,
  },
  send: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  noticeText: { flex: 1, fontSize: 13, color: colors.muted },
});
