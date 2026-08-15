import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, FlatList, StyleSheet, ActivityIndicator, RefreshControl,
  TouchableOpacity, TextInput, Modal, ScrollView, Platform, useWindowDimensions
} from 'react-native';
import { adminTaskService } from '../../src/services/services';
import { radius, typography, shadows, spacing } from '../../src/theme/tokens';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/context/AuthContext';
import {
  CheckSquare, Search, ChevronDown, Calendar, MessageSquare, User,
  Send, X, CheckCircle2, XCircle
} from 'lucide-react-native';
import AppHeader from '../../src/components/AppHeader';

const PRIORITY_COLORS = {
  high: { label: 'High', color: '#EF4444', bg: 'rgba(239, 68, 68, 0.1)' },
  medium: { label: 'Medium', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.1)' },
  low: { label: 'Low', color: '#10B981', bg: 'rgba(16, 185, 129, 0.1)' },
};

const STATUS_CONFIG = {
  'not-started': { label: 'Not Started', color: '#6B7280', bg: 'rgba(107, 114, 128, 0.1)' },
  'in-progress': { label: 'In Progress', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.1)' },
  finished: { label: 'Finished', color: '#10B981', bg: 'rgba(16, 185, 129, 0.1)' },
};

export default function SystemTasksDashboard() {
  const { THEME } = useTheme();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const currentUserId = user?._id || user?.id;

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');

  const [statusFilterOpen, setStatusFilterOpen] = useState(false);
  const [priorityFilterOpen, setPriorityFilterOpen] = useState(false);

  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [commentText, setCommentText] = useState('');
  
  const [nativeStatusModalOpen, setNativeStatusModalOpen] = useState(false);
  const [nativeStatusTask, setNativeStatusTask] = useState(null);
  
  const [toast, setToast] = useState({ visible: false, message: '', type: 'success' });

  const showToast = (message, type = 'success') => {
    setToast({ visible: true, message, type });
    setTimeout(() => setToast(p => ({ ...p, visible: false })), 3000);
  };

  const fetchTasksData = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    try {
      const tasksRes = await adminTaskService.getTasks();
      const loadedTasks = tasksRes.data?.data || tasksRes.data || tasksRes || [];
      setTasks(Array.isArray(loadedTasks) ? loadedTasks : []);
    } catch (err) {
      showToast('Failed to fetch tasks', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchTasksData(); }, [fetchTasksData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchTasksData(true);
  };

  const handleOpenDetails = (task) => {
    setSelectedTask(task);
    setDetailsModalOpen(true);
    adminTaskService.markAsSeen(task._id).catch(() => {});
    setTasks(prev => prev.map(t =>
      t._id === task._id ? { ...t, seenBy: [...(t.seenBy || []), currentUserId] } : t
    ));
  };

  const handleUpdateStatus = async (taskId, newStatus) => {
    setActionLoading(taskId);
    try {
      await adminTaskService.updateTaskStatus(taskId, { status: newStatus });
      showToast('Task status updated', 'success');
      
      setTasks(prev => prev.map(t => {
        if (t._id === taskId) {
          const updatedAssigned = (t.assignedTo || []).map(a => {
            const adminId = a.adminId?._id || a.adminId;
            if (String(adminId) === String(currentUserId)) return { ...a, status: newStatus };
            return a;
          });
          return { ...t, assignedTo: updatedAssigned };
        }
        return t;
      }));

      if (selectedTask?._id === taskId) {
        setSelectedTask(prev => {
          const updatedAssigned = (prev.assignedTo || []).map(a => {
            const adminId = a.adminId?._id || a.adminId;
            if (String(adminId) === String(currentUserId)) return { ...a, status: newStatus };
            return a;
          });
          return { ...prev, assignedTo: updatedAssigned };
        });
      }
    } catch (err) {
      showToast('Error updating status', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleAddComment = async () => {
    if (!commentText.trim()) return;
    try {
      const res = await adminTaskService.addComment(selectedTask._id, { text: commentText });
      const updatedTask = res.data?.data || res.data || res;
      setSelectedTask(updatedTask);
      setTasks(prev => prev.map(t => t._id === selectedTask._id ? updatedTask : t));
      setCommentText('');
      showToast('Comment added', 'success');
    } catch (err) {
      showToast('Failed to add comment', 'error');
    }
  };

  const filteredTasks = useMemo(() => {
    return tasks.filter(task => {
      const title = String(task.title || '').toLowerCase();
      const desc = String(task.description || '').toLowerCase();
      const matchesSearch = title.includes(searchQuery.toLowerCase()) || desc.includes(searchQuery.toLowerCase());

      let matchesStatus = true;
      if (statusFilter !== 'all') {
        matchesStatus = Array.isArray(task.assignedTo) && task.assignedTo.some(a => {
          const adminId = a.adminId?._id || a.adminId;
          return String(adminId) === String(currentUserId) && a.status === statusFilter;
        });
      }

      const matchesPriority = priorityFilter === 'all' || task.priority === priorityFilter;
      return matchesSearch && matchesStatus && matchesPriority;
    });
  }, [tasks, searchQuery, statusFilter, priorityFilter, currentUserId]);

  const stats = useMemo(() => {
    const res = { total: tasks.length, inProgress: 0, finished: 0, high: 0 };
    tasks.forEach(t => {
      if (t.priority === 'high') res.high++;
      const myAssignment = Array.isArray(t.assignedTo) && t.assignedTo.find(a => {
        const adminId = a.adminId?._id || a.adminId;
        return String(adminId) === String(currentUserId);
      });
      if (myAssignment) {
        if (myAssignment.status === 'in-progress') res.inProgress++;
        if (myAssignment.status === 'finished') res.finished++;
      } else if (Array.isArray(t.assignedTo)) {
        if (t.assignedTo.some(a => a.status === 'in-progress')) res.inProgress++;
        if (t.assignedTo.every(a => a.status === 'finished')) res.finished++;
      }
    });
    return res;
  }, [tasks, currentUserId]);

  const hasNewActivity = (task) => !currentUserId || !Array.isArray(task.seenBy) || !task.seenBy.includes(currentUserId);

  const styles = createStyles(THEME);

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <AppHeader title="System Tasks" subtitle={`${stats.total} total tasks`} />

      {/* STATS SCROLL */}
      <View style={{ flexGrow: 0, marginBottom: 12 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.statsScroll}>
          <View style={[styles.statBox, { borderColor: '#3B82F6' }]}>
            <Text style={[styles.statValue, { color: '#3B82F6' }]}>{stats.total}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
          <View style={[styles.statBox, { borderColor: '#F59E0B' }]}>
            <Text style={[styles.statValue, { color: '#F59E0B' }]}>{stats.inProgress}</Text>
            <Text style={styles.statLabel}>In Progress</Text>
          </View>
          <View style={[styles.statBox, { borderColor: '#10B981' }]}>
            <Text style={[styles.statValue, { color: '#10B981' }]}>{stats.finished}</Text>
            <Text style={styles.statLabel}>Finished</Text>
          </View>
          <View style={[styles.statBox, { borderColor: '#EF4444' }]}>
            <Text style={[styles.statValue, { color: '#EF4444' }]}>{stats.high}</Text>
            <Text style={styles.statLabel}>High Priority</Text>
          </View>
        </ScrollView>
      </View>

      {/* FILTERS */}
      <View style={styles.filtersContainer}>
        <View style={styles.searchBar}>
          <Search size={16} color={THEME.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search tasks..."
            placeholderTextColor={THEME.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            scrollEnabled={false}
            multiline={false}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity style={styles.filterBtn} onPress={() => setStatusFilterOpen(true)}>
            <Text style={styles.filterBtnText}>{statusFilter === 'all' ? 'All Status' : STATUS_CONFIG[statusFilter]?.label}</Text>
            <ChevronDown size={14} color={THEME.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.filterBtn} onPress={() => setPriorityFilterOpen(true)}>
            <Text style={styles.filterBtnText}>{priorityFilter === 'all' ? 'All Priority' : PRIORITY_COLORS[priorityFilter]?.label}</Text>
            <ChevronDown size={14} color={THEME.textMuted} />
          </TouchableOpacity>
        </View>
      </View>

      {/* LIST */}
      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={THEME.primary} /></View>
      ) : (
        <FlatList
          data={filteredTasks}
          keyExtractor={item => item._id}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <CheckSquare size={40} color={THEME.textMuted} />
              <Text style={{ color: THEME.textMuted, marginTop: 10 }}>No tasks found</Text>
            </View>
          }
          renderItem={({ item }) => {
            const prio = PRIORITY_COLORS[item.priority] || PRIORITY_COLORS.medium;
            const myAssignment = Array.isArray(item.assignedTo) && item.assignedTo.find(a => String(a.adminId?._id || a.adminId) === String(currentUserId));
            const stat = STATUS_CONFIG[myAssignment?.status || 'not-started'];
            
            return (
              <TouchableOpacity style={styles.taskCard} onPress={() => handleOpenDetails(item)}>
                {hasNewActivity(item) && <View style={styles.newBadge} />}
                
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                  <Text style={[styles.taskTitle, { color: THEME.text, flex: 1 }]} numberOfLines={1}>{item.title}</Text>
                  <View style={[styles.badge, { backgroundColor: prio.bg }]}>
                    <Text style={{ color: prio.color, fontSize: 10, fontWeight: '700' }}>{prio.label}</Text>
                  </View>
                </View>

                <Text style={{ color: THEME.textMuted, fontSize: 13, marginBottom: 12 }} numberOfLines={2}>{item.description}</Text>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <View style={styles.meta}>
                      <Calendar size={12} color={THEME.textMuted} />
                      <Text style={{ fontSize: 11, color: THEME.textMuted, fontWeight: '600' }}>
                        {item.dueDate ? new Date(item.dueDate).toLocaleDateString() : 'No date'}
                      </Text>
                    </View>
                    <View style={styles.meta}>
                      <MessageSquare size={12} color={THEME.textMuted} />
                      <Text style={{ fontSize: 11, color: THEME.textMuted, fontWeight: '600' }}>{item.comments?.length || 0}</Text>
                    </View>
                  </View>
                  <View style={[styles.badge, { backgroundColor: stat.bg }]}>
                    <Text style={{ color: stat.color, fontSize: 10, fontWeight: '700' }}>{stat.label}</Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* DETAILS MODAL */}
      <Modal visible={detailsModalOpen} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Task Details</Text>
              <TouchableOpacity onPress={() => setDetailsModalOpen(false)}><X size={24} color={THEME.text} /></TouchableOpacity>
            </View>

            {selectedTask && (
              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
                  <Text style={[styles.taskTitle, { color: THEME.text, flex: 1 }]}>{selectedTask.title}</Text>
                  <View style={[styles.badge, { backgroundColor: (PRIORITY_COLORS[selectedTask.priority] || PRIORITY_COLORS.medium).bg }]}>
                    <Text style={{ color: (PRIORITY_COLORS[selectedTask.priority] || PRIORITY_COLORS.medium).color, fontSize: 11, fontWeight: '700' }}>
                      {(PRIORITY_COLORS[selectedTask.priority] || PRIORITY_COLORS.medium).label}
                    </Text>
                  </View>
                </View>

                <View style={styles.detailBox}>
                  <Text style={{ color: THEME.text, fontSize: 14, lineHeight: 20 }}>{selectedTask.description}</Text>
                </View>

                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 20 }}>
                  <View style={styles.detailMeta}>
                    <User size={14} color={THEME.textMuted} />
                    <Text style={{ fontSize: 12, color: THEME.textMuted }}>Created by: {selectedTask.createdBy?.username || 'Admin'}</Text>
                  </View>
                  <View style={styles.detailMeta}>
                    <Calendar size={14} color={THEME.textMuted} />
                    <Text style={{ fontSize: 12, color: THEME.textMuted }}>Due: {selectedTask.dueDate ? new Date(selectedTask.dueDate).toLocaleDateString() : 'N/A'}</Text>
                  </View>
                </View>

                <Text style={styles.sectionTitle}>Status</Text>
                <View style={{ gap: 8, marginBottom: 24 }}>
                  {(selectedTask.assignedTo || []).map((assignment, index) => {
                    const adminId = assignment.adminId?._id || assignment.adminId;
                    const isMe = String(adminId) === String(currentUserId);
                    const statusVal = assignment.status || 'not-started';
                    const displayName = assignment.adminId?.username || 'User';

                    return (
                      <View key={index} style={styles.assigneeRow}>
                        <Text style={{ color: THEME.text, fontWeight: '700', fontSize: 14, flex: 1 }}>{displayName} {isMe && '(You)'}</Text>
                        {isMe ? (
                          <TouchableOpacity 
                            style={[styles.badge, { backgroundColor: STATUS_CONFIG[statusVal]?.bg, flexDirection: 'row', gap: 4, alignItems: 'center' }]}
                            onPress={() => {
                              setNativeStatusTask({ taskId: selectedTask._id, currentStatus: statusVal });
                              setNativeStatusModalOpen(true);
                            }}
                          >
                            <Text style={{ color: STATUS_CONFIG[statusVal]?.color, fontSize: 12, fontWeight: '700' }}>{STATUS_CONFIG[statusVal]?.label}</Text>
                            <ChevronDown size={14} color={STATUS_CONFIG[statusVal]?.color} />
                          </TouchableOpacity>
                        ) : (
                          <View style={[styles.badge, { backgroundColor: STATUS_CONFIG[statusVal]?.bg }]}>
                            <Text style={{ color: STATUS_CONFIG[statusVal]?.color, fontSize: 12, fontWeight: '700' }}>{STATUS_CONFIG[statusVal]?.label}</Text>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>

                <Text style={styles.sectionTitle}>Comments ({selectedTask.comments?.length || 0})</Text>
                {selectedTask.comments?.map(comment => (
                  <View key={comment._id} style={styles.commentCard}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                      <Text style={{ fontWeight: '700', color: THEME.primary, fontSize: 13 }}>{comment.createdBy?.username || 'User'}</Text>
                      <Text style={{ fontSize: 10, color: THEME.textMuted }}>{new Date(comment.createdAt).toLocaleDateString()}</Text>
                    </View>
                    <Text style={{ color: THEME.text, fontSize: 13, lineHeight: 18 }}>{comment.text}</Text>
                  </View>
                ))}
              </ScrollView>
            )}

            {/* Comment Input */}
            <View style={styles.commentInputRow}>
              <TextInput
                style={styles.commentInput}
                placeholder="Write a comment..."
                placeholderTextColor={THEME.textMuted}
                value={commentText}
                onChangeText={setCommentText}
              />
              <TouchableOpacity style={[styles.sendBtn, { backgroundColor: THEME.primary }]} onPress={handleAddComment}>
                <Send size={16} color="#FFF" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* FILTER & STATUS SELECT MODAL */}
      <Modal visible={statusFilterOpen || priorityFilterOpen || nativeStatusModalOpen} transparent animationType="fade">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => { setStatusFilterOpen(false); setPriorityFilterOpen(false); setNativeStatusModalOpen(false); }}>
          <View style={styles.selectSheet}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: THEME.text, marginBottom: 16, textAlign: 'center' }}>
              {statusFilterOpen ? 'Filter by Status' : priorityFilterOpen ? 'Filter by Priority' : 'Update Status'}
            </Text>
            
            {statusFilterOpen && ['all', 'not-started', 'in-progress', 'finished'].map(val => (
              <TouchableOpacity key={val} style={styles.selectItem} onPress={() => { setStatusFilter(val); setStatusFilterOpen(false); }}>
                <Text style={{ fontSize: 15, color: THEME.text, fontWeight: statusFilter === val ? '700' : '500' }}>
                  {val === 'all' ? 'All Status' : STATUS_CONFIG[val]?.label}
                </Text>
              </TouchableOpacity>
            ))}

            {priorityFilterOpen && ['all', 'high', 'medium', 'low'].map(val => (
              <TouchableOpacity key={val} style={styles.selectItem} onPress={() => { setPriorityFilter(val); setPriorityFilterOpen(false); }}>
                <Text style={{ fontSize: 15, color: THEME.text, fontWeight: priorityFilter === val ? '700' : '500' }}>
                  {val === 'all' ? 'All Priority' : PRIORITY_COLORS[val]?.label}
                </Text>
              </TouchableOpacity>
            ))}

            {nativeStatusModalOpen && ['not-started', 'in-progress', 'finished'].map(val => (
              <TouchableOpacity key={val} style={styles.selectItem} onPress={() => { handleUpdateStatus(nativeStatusTask.taskId, val); setNativeStatusModalOpen(false); }}>
                <Text style={{ fontSize: 15, color: THEME.text, fontWeight: nativeStatusTask?.currentStatus === val ? '700' : '500' }}>{STATUS_CONFIG[val]?.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* TOAST */}
      {toast.visible && (
        <View style={[styles.toast, { borderLeftColor: toast.type === 'success' ? '#10B981' : '#EF4444', backgroundColor: THEME.surface }]}>
          {toast.type === 'success' ? <CheckCircle2 size={18} color="#10B981" /> : <XCircle size={18} color="#EF4444" />}
          <Text style={{ color: THEME.text, fontSize: 14, fontWeight: '600', flex: 1 }}>{toast.message}</Text>
        </View>
      )}
    </View>
  );
}

const createStyles = (THEME) => StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  
  header: {
    margin: spacing.lg,
    marginBottom: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    ...shadows.sm,
  },
  headerIcon: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: typography.lg, fontWeight: '800' },

  statsScroll: { paddingHorizontal: spacing.lg, gap: 12, flexDirection: 'row' },
  statBox: {
    backgroundColor: THEME.surface,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: THEME.border,
    borderLeftWidth: 4,
    minWidth: 100,
    ...shadows.sm,
  },
  statValue: { fontSize: 22, fontWeight: '900', marginBottom: 2 },
  statLabel: { fontSize: 11, fontWeight: '700', color: THEME.textMuted },

  filtersContainer: { paddingHorizontal: spacing.lg, marginBottom: spacing.sm, gap: 8 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: THEME.surface,
    borderRadius: radius.md, paddingHorizontal: 12, height: 44, borderWidth: 1, borderColor: THEME.border
  },
  searchInput: { flex: 1, height: '100%', paddingVertical: 0, color: THEME.text, fontSize: 14, marginLeft: 8 },
  filterBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: THEME.surface, height: 40, borderRadius: radius.md, paddingHorizontal: 12, borderWidth: 1, borderColor: THEME.border
  },
  filterBtnText: { fontSize: 12, fontWeight: '700', color: THEME.text },

  listContent: { padding: spacing.lg, paddingBottom: 100, gap: spacing.md },
  taskCard: {
    backgroundColor: THEME.surface, borderRadius: radius.lg, padding: 16,
    borderWidth: 1, borderColor: THEME.border, ...shadows.sm,
  },
  taskTitle: { fontSize: 16, fontWeight: '800' },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.full },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: THEME.bg, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.md },
  newBadge: { position: 'absolute', top: -4, right: -4, width: 12, height: 12, borderRadius: 6, backgroundColor: '#EF4444', borderWidth: 2, borderColor: THEME.surface },

  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  empty: { alignItems: 'center', padding: 40 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: THEME.bg, height: '90%', borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, backgroundColor: THEME.surface, borderBottomWidth: 1, borderBottomColor: THEME.border },
  modalTitle: { fontSize: 18, fontWeight: '800', color: THEME.text },
  
  detailBox: { backgroundColor: THEME.surface, padding: 16, borderRadius: radius.md, borderWidth: 1, borderColor: THEME.border, marginBottom: 12 },
  detailMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: THEME.surface, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md, borderWidth: 1, borderColor: THEME.border },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: THEME.textMuted, textTransform: 'uppercase', marginBottom: 12 },
  assigneeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: THEME.surface, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: THEME.border },
  commentCard: { backgroundColor: THEME.surface, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: THEME.border, marginBottom: 8 },

  commentInputRow: { flexDirection: 'row', padding: 16, backgroundColor: THEME.surface, borderTopWidth: 1, borderTopColor: THEME.border, gap: 12 },
  commentInput: { flex: 1, backgroundColor: THEME.bg, borderRadius: 99, paddingHorizontal: 16, height: 44, color: THEME.text, borderWidth: 1, borderColor: THEME.border },
  sendBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },

  selectSheet: { backgroundColor: THEME.surface, padding: 24, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  selectItem: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: THEME.border, alignItems: 'center' },

  toast: { position: 'absolute', top: Platform.OS === 'ios' ? 50 : 20, left: 16, right: 16, borderRadius: 10, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10, borderLeftWidth: 4, elevation: 8, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8, zIndex: 9999 },
});
