import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, FlatList, StyleSheet, ActivityIndicator, RefreshControl,
  TouchableOpacity, TextInput, Alert
} from 'react-native';
import { adminTaskService } from '../../src/services/services';
import { radius, typography, shadows, spacing } from '../../src/theme/tokens';
import { useTheme } from '../../src/context/ThemeContext';
import { CheckCircle2, Clock, Send, User } from 'lucide-react-native';
import AppHeader from '../../src/components/AppHeader';
import UniversalBottomNav from '../../src/components/UniversalBottomNav';

export default function AdminTasksScreen() {
  const { THEME } = useTheme();
  const styles = useMemo(() => createStyles(THEME), [THEME]);

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [commentText, setCommentText] = useState({});
  const [submittingComment, setSubmittingComment] = useState(null);

  const fetchTasks = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await adminTaskService.getTasks();
      const data = res.data?.data || res.data || [];
      setTasks(Array.isArray(data) ? data : []);
    } catch (err) {
      console.warn('[AdminTasks]', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchTasks(true);
  };

  const handleStatusUpdate = async (id, currentStatus) => {
    const nextStatus = currentStatus === 'completed' ? 'pending' : 'completed';
    try {
      await adminTaskService.updateTaskStatus(id, { status: nextStatus });
      setTasks((prev) =>
        prev.map((t) => (t._id === id ? { ...t, status: nextStatus } : t))
      );
    } catch (err) {
      Alert.alert('خطأ', 'تعذر تحديث حالة المهمة');
    }
  };

  const handleAddComment = async (taskId) => {
    const text = (commentText[taskId] || '').trim();
    if (!text) return;

    setSubmittingComment(taskId);
    try {
      await adminTaskService.addComment(taskId, { comment: text });
      setCommentText((prev) => ({ ...prev, [taskId]: '' }));
      fetchTasks(true);
    } catch (err) {
      Alert.alert('خطأ', 'تعذر إضافة التعليق');
    } finally {
      setSubmittingComment(null);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: THEME.bg }]}>
      <AppHeader title="مهام الإدارة" subtitle="متابعة المهام والتعليقات" />

      {loading ? (
        <ActivityIndicator size="large" color={THEME.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={tasks}
          keyExtractor={(item) => item._id || Math.random().toString()}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[THEME.primary]} />}
          contentContainerStyle={{ padding: spacing.md }}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <CheckCircle2 size={48} color={THEME.textMuted} />
              <Text style={styles.emptyText}>لا توجد مهام إدارية حالياً</Text>
            </View>
          }
          renderItem={({ item }) => {
            const isCompleted = item.status === 'completed';
            return (
              <View style={[styles.taskCard, { backgroundColor: THEME.surface, borderColor: THEME.border }]}>
                <View style={styles.cardHeader}>
                  <TouchableOpacity
                    onPress={() => handleStatusUpdate(item._id, item.status)}
                    style={[styles.statusBadge, isCompleted ? styles.statusDone : styles.statusPending]}
                  >
                    {isCompleted ? <CheckCircle2 size={14} color="#10B981" /> : <Clock size={14} color="#F59E0B" />}
                    <Text style={[styles.statusText, { color: isCompleted ? '#10B981' : '#F59E0B' }]}>
                      {isCompleted ? 'مكتملة' : 'قيد الانتظار'}
                    </Text>
                  </TouchableOpacity>
                  <Text style={[styles.taskTitle, { color: THEME.text }]}>{item.title || item.taskName || 'مهمة بدون عنوان'}</Text>
                </View>

                {item.description ? (
                  <Text style={[styles.taskDesc, { color: THEME.textMuted }]}>{item.description}</Text>
                ) : null}

                {/* Comments Section */}
                <View style={[styles.commentsBox, { borderColor: THEME.border }]}>
                  <Text style={[styles.commentsTitle, { color: THEME.text }]}>التعليقات ({item.comments?.length || 0})</Text>
                  {(item.comments || []).map((c, idx) => (
                    <View key={c._id || idx} style={styles.commentItem}>
                      <User size={12} color={THEME.textMuted} />
                      <Text style={[styles.commentUser, { color: THEME.primary }]}>{c.userName || 'مستخدم'}: </Text>
                      <Text style={[styles.commentBody, { color: THEME.text }]}>{c.comment || c.text}</Text>
                    </View>
                  ))}

                  <View style={styles.inputRow}>
                    <TextInput
                      style={[styles.commentInput, { color: THEME.text, borderColor: THEME.border }]}
                      placeholder="أضف تعليقاً..."
                      placeholderTextColor={THEME.textMuted}
                      value={commentText[item._id] || ''}
                      onChangeText={(val) => setCommentText((prev) => ({ ...prev, [item._id]: val }))}
                    />
                    <TouchableOpacity
                      onPress={() => handleAddComment(item._id)}
                      disabled={submittingComment === item._id}
                      style={[styles.sendBtn, { backgroundColor: THEME.primary }]}
                    >
                      {submittingComment === item._id ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <Send size={14} color="#fff" />
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          }}
        />
      )}
      <UniversalBottomNav />
    </View>
  );
}

function createStyles(THEME) {
  return StyleSheet.create({
    container: { flex: 1 },
    emptyWrap: { alignItems: 'center', justifyContent: 'center', marginTop: 60, gap: 12 },
    emptyText: { color: THEME.textMuted, fontSize: typography.md, fontWeight: '600' },
    taskCard: {
      borderRadius: radius.md,
      borderWidth: 1,
      padding: spacing.md,
      marginBottom: spacing.md,
      ...shadows.sm,
    },
    cardHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
    taskTitle: { fontSize: typography.md, fontWeight: '700', flex: 1, textAlign: 'right' },
    statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
    statusDone: { backgroundColor: '#10B98118' },
    statusPending: { backgroundColor: '#F59E0B18' },
    statusText: { fontSize: typography.xs, fontWeight: '700' },
    taskDesc: { fontSize: typography.sm, marginTop: 6, textAlign: 'right' },
    commentsBox: { marginTop: 12, paddingTop: 10, borderTopWidth: 1 },
    commentsTitle: { fontSize: typography.xs, fontWeight: '700', marginBottom: 6, textAlign: 'right' },
    commentItem: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4, marginBottom: 4 },
    commentUser: { fontSize: typography.xs, fontWeight: '700' },
    commentBody: { fontSize: typography.xs },
    inputRow: { flexDirection: 'row', gap: 8, marginTop: 8, alignItems: 'center' },
    commentInput: { flex: 1, borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 6, fontSize: typography.xs, textAlign: 'right' },
    sendBtn: { padding: 8, borderRadius: radius.sm, justifyContent: 'center', alignItems: 'center' },
  });
}
