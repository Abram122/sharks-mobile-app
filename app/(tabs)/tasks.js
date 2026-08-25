import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, FlatList, StyleSheet, RefreshControl,
  TouchableOpacity, TextInput, Modal, ScrollView, Platform, useWindowDimensions
} from 'react-native';
import { adminTaskService } from '../../src/services/services';
import { radius, shadows, spacing } from '../../src/theme/tokens';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/context/AuthContext';
import {
  CheckSquare, ChevronDown, Calendar, MessageSquare, User,
  Send, X, CheckCircle2, XCircle
} from 'lucide-react-native';
import AppHeader from '../../src/components/AppHeader';
import SearchFilterBar from '../../src/components/SearchFilterBar';
import EmptyState from '../../src/components/EmptyState';
import { SkeletonCard } from '../../src/components/SkeletonLoader';

export default function SystemTasksDashboard() {
  const { THEME } = useTheme();
  const styles = useMemo(() => createStyles(THEME), [THEME]);
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const currentUserId = user?._id || user?.id;

  const PRIORITY_COLORS = useMemo(() => ({
    high: { label: 'عالية (High)', color: THEME.danger, bg: THEME.danger + '18' },
    medium: { label: 'متوسطة (Medium)', color: THEME.warning, bg: THEME.warning + '18' },
    low: { label: 'منخفضة (Low)', color: THEME.success, bg: THEME.success + '18' },
  }), [THEME]);

  const STATUS_CONFIG = useMemo(() => ({
    'not-started': { label: 'لم تبدأ', color: THEME.textMuted, bg: THEME.textMuted + '18' },
    'in-progress': { label: 'قيد التنفيذ', color: THEME.warning, bg: THEME.warning + '18' },
    finished: { label: 'مكتملة', color: THEME.success, bg: THEME.success + '18' },
  }), [THEME]);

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
    if (!user) return;
    if (!isSilent) setLoading(true);
    try {
      const res = await adminTaskService.getAll();
      const taskList = res.data?.data || res.data || [];
      setTasks(Array.isArray(taskList) ? taskList : []);
    } catch (err) {
      showToast('فشل تحميل المهام', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    fetchTasksData();
  }, [fetchTasksData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchTasksData(true);
  };

  const handleOpenDetails = async (task) => {
    setSelectedTask(task);
    setDetailsModalOpen(true);
    if (currentUserId && (!Array.isArray(task.seenBy) || !task.seenBy.includes(currentUserId))) {
      try {
        await adminTaskService.markSeen(task._id);
        setTasks(prev => prev.map(t => {
          if (t._id === task._id) {
            const seen = Array.isArray(t.seenBy) ? [...t.seenBy, currentUserId] : [currentUserId];
            return { ...t, seenBy: seen };
          }
          return t;
        }));
      } catch (err) {
        console.warn('Failed to mark task as seen', err);
      }
    }
  };

  const handleUpdateStatus = async (taskId, newStatus) => {
    setActionLoading(taskId);
    try {
      await adminTaskService.updateMyStatus(taskId, { status: newStatus });
      setTasks(prev => prev.map(t => {
        if (t._id === taskId && Array.isArray(t.assignedTo)) {
          const updatedAssigned = t.assignedTo.map(a => {
            const adminId = a.adminId?._id || a.adminId;
            if (String(adminId) === String(currentUserId)) {
              return { ...a, status: newStatus };
            }
            return a;
          });
          return { ...t, assignedTo: updatedAssigned };
        }
        return t;
      }));
      if (selectedTask && selectedTask._id === taskId) {
        setSelectedTask(prev => {
          if (!prev || !Array.isArray(prev.assignedTo)) return prev;
          const updatedAssigned = prev.assignedTo.map(a => {
            const adminId = a.adminId?._id || a.adminId;
            if (String(adminId) === String(currentUserId)) {
              return { ...a, status: newStatus };
            }
            return a;
          });
          return { ...prev, assignedTo: updatedAssigned };
        });
      }
      showToast('تم تحديث حالة المهمة بنجاح', 'success');
    } catch (err) {
      showToast('فشل تحديث حالة المهمة', 'error');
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
      showToast('تمت إضافة التعليق', 'success');
    } catch (err) {
      showToast('فشل إضافة التعليق', 'error');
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

  if (!user) return null;

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <AppHeader
        title="المهام والتكليفات"
        subtitle="متابعة وتحديث حالة المهام الإدارية"
      />

      {/* STATS SCROLL */}
      <View style={{ flexGrow: 0, marginBottom: spacing.xs }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.statsScroll}>
          <View style={[styles.statBox, { borderLeftColor: THEME.primary }]}>
            <Text style={[styles.statValue, { color: THEME.primary }]}>{stats.total}</Text>
            <Text style={styles.statLabel}>إجمالي المهام</Text>
          </View>
          <View style={[styles.statBox, { borderLeftColor: THEME.warning }]}>
            <Text style={[styles.statValue, { color: THEME.warning }]}>{stats.inProgress}</Text>
            <Text style={styles.statLabel}>قيد التنفيذ</Text>
          </View>
          <View style={[styles.statBox, { borderLeftColor: THEME.success }]}>
            <Text style={[styles.statValue, { color: THEME.success }]}>{stats.finished}</Text>
            <Text style={styles.statLabel}>المكتملة</Text>
          </View>
          <View style={[styles.statBox, { borderLeftColor: THEME.danger }]}>
            <Text style={[styles.statValue, { color: THEME.danger }]}>{stats.high}</Text>
            <Text style={styles.statLabel}>أولوية عالية</Text>
          </View>
        </ScrollView>
      </View>

      {/* FILTERS */}
      <View style={styles.filtersContainer}>
        <SearchFilterBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="ابحث في عنوان المهمة أو الوصف..."
          containerStyle={{ marginHorizontal: 0, marginBottom: 0 }}
        />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity style={styles.filterBtn} onPress={() => setStatusFilterOpen(true)}>
            <Text style={styles.filterBtnText}>{statusFilter === 'all' ? 'كل الحالات' : STATUS_CONFIG[statusFilter]?.label}</Text>
            <ChevronDown size={14} color={THEME.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.filterBtn} onPress={() => setPriorityFilterOpen(true)}>
            <Text style={styles.filterBtnText}>{priorityFilter === 'all' ? 'كل الأولويات' : PRIORITY_COLORS[priorityFilter]?.label}</Text>
            <ChevronDown size={14} color={THEME.textMuted} />
          </TouchableOpacity>
        </View>
      </View>

      {/* LIST */}
      {loading ? (
        <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.xs }}>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : (
        <FlatList
          data={filteredTasks}
          keyExtractor={item => item._id}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[THEME.primary]} />}
          ListEmptyComponent={
            <EmptyState
              icon={CheckSquare}
              title="لا توجد مهام حالياً"
              subtitle={searchQuery ? "لم يتم العثور على نتائج مطابقة للبحث" : "ستظهر هنا المهام والتكليفات المسندة لك فور إضافتها"}
            />
          }
          renderItem={({ item }) => {
            const prio = PRIORITY_COLORS[item.priority] || PRIORITY_COLORS.medium;
            const myAssignment = Array.isArray(item.assignedTo) && item.assignedTo.find(a => {
              const adminId = a.adminId?._id || a.adminId;
              return String(adminId) === String(currentUserId);
            });
            const myStatus = myAssignment?.status || 'not-started';
            const statusCfg = STATUS_CONFIG[myStatus] || STATUS_CONFIG['not-started'];
            const isUnseen = hasNewActivity(item);

            return (
              <TouchableOpacity
                style={[styles.taskCard, { backgroundColor: THEME.surface, borderColor: THEME.border }]}
                onPress={() => handleOpenDetails(item)}
                activeOpacity={0.7}
              >
                {/* UNSEEN BADGE */}
                {isUnseen && <View style={styles.newBadge} />}

                {/* HEADER ROW: Title & Priority */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 8 }}>
                  <Text style={[styles.taskTitle, { color: THEME.text, flex: 1 }]} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <View style={[styles.badge, { backgroundColor: prio.bg }]}>
                    <Text style={{ color: prio.color, fontSize: 11, fontWeight: '800' }}>{prio.label}</Text>
                  </View>
                </View>

                {/* DESCRIPTION */}
                {item.description ? (
                  <Text style={{ color: THEME.textMuted, fontSize: 13, lineHeight: 18, marginBottom: 12 }} numberOfLines={2}>
                    {item.description}
                  </Text>
                ) : null}

                {/* FOOTER: Due Date, Status Button, Comments Count */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: THEME.border, paddingTop: 10 }}>
                  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                    {item.dueDate ? (
                      <View style={styles.meta}>
                        <Calendar size={12} color={THEME.textMuted} />
                        <Text style={{ color: THEME.textMuted, fontSize: 11, fontWeight: '600' }}>
                          {new Date(item.dueDate).toLocaleDateString('ar-EG')}
                        </Text>
                      </View>
                    ) : null}

                    {Array.isArray(item.comments) && item.comments.length > 0 ? (
                      <View style={styles.meta}>
                        <MessageSquare size={12} color={THEME.textMuted} />
                        <Text style={{ color: THEME.textMuted, fontSize: 11, fontWeight: '600' }}>
                          {item.comments.length}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {/* STATUS PILL BUTTON */}
                  {myAssignment ? (
                    <TouchableOpacity
                      style={[styles.badge, { backgroundColor: statusCfg.bg, flexDirection: 'row', alignItems: 'center', gap: 4 }]}
                      onPress={(e) => {
                        e.stopPropagation?.();
                        setNativeStatusTask({ taskId: item._id, currentStatus: myStatus });
                        setNativeStatusModalOpen(true);
                      }}
                    >
                      <Text style={{ color: statusCfg.color, fontSize: 11, fontWeight: '800' }}>{statusCfg.label}</Text>
                      <ChevronDown size={10} color={statusCfg.color} />
                    </TouchableOpacity>
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* TASK DETAILS MODAL */}
      <Modal visible={detailsModalOpen} animationType="slide" transparent onRequestClose={() => setDetailsModalOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* MODAL HEADER */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>تفاصيل المهمة</Text>
              <TouchableOpacity onPress={() => setDetailsModalOpen(false)}>
                <X size={20} color={THEME.textMuted} />
              </TouchableOpacity>
            </View>

            {selectedTask && (
              <ScrollView style={{ flex: 1, padding: 16 }}>
                {/* Title & Priority */}
                <View style={styles.detailBox}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <Text style={{ fontSize: 18, fontWeight: '900', color: THEME.text, flex: 1 }}>{selectedTask.title}</Text>
                    <View style={[styles.badge, { backgroundColor: PRIORITY_COLORS[selectedTask.priority]?.bg }]}>
                      <Text style={{ color: PRIORITY_COLORS[selectedTask.priority]?.color, fontSize: 11, fontWeight: '800' }}>
                        {PRIORITY_COLORS[selectedTask.priority]?.label}
                      </Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 14, color: THEME.textMuted, lineHeight: 20 }}>{selectedTask.description || 'لا يوجد وصف'}</Text>
                </View>

                {/* Due Date & Creator */}
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
                  {selectedTask.dueDate && (
                    <View style={[styles.detailMeta, { flex: 1 }]}>
                      <Calendar size={14} color={THEME.primary} />
                      <Text style={{ fontSize: 12, fontWeight: '700', color: THEME.text }}>
                        تاريخ الاستحقاق: {new Date(selectedTask.dueDate).toLocaleDateString('ar-EG')}
                      </Text>
                    </View>
                  )}
                  {selectedTask.createdBy && (
                    <View style={[styles.detailMeta, { flex: 1 }]}>
                      <User size={14} color={THEME.primary} />
                      <Text style={{ fontSize: 12, fontWeight: '700', color: THEME.text }}>
                        بواسطة: {selectedTask.createdBy?.fullName || selectedTask.createdBy?.username || 'الإدارة'}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Assignees & Statuses */}
                <Text style={styles.sectionTitle}>المسند إليهم وحالتهم</Text>
                <View style={{ gap: 8, marginBottom: 16 }}>
                  {Array.isArray(selectedTask.assignedTo) && selectedTask.assignedTo.map((a, idx) => {
                    const admin = a.adminId || {};
                    const isMe = String(admin._id || admin) === String(currentUserId);
                    const stCfg = STATUS_CONFIG[a.status] || STATUS_CONFIG['not-started'];
                    return (
                      <View key={idx} style={styles.assigneeRow}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <User size={14} color={THEME.textMuted} />
                          <Text style={{ fontSize: 13, fontWeight: isMe ? '800' : '600', color: isMe ? THEME.primary : THEME.text }}>
                            {admin.fullName || admin.username || 'عضو فريق'} {isMe && '(أنت)'}
                          </Text>
                        </View>
                        {isMe ? (
                          <TouchableOpacity
                            style={[styles.badge, { backgroundColor: stCfg.bg, flexDirection: 'row', alignItems: 'center', gap: 4 }]}
                            onPress={() => {
                              setNativeStatusTask({ taskId: selectedTask._id, currentStatus: a.status });
                              setNativeStatusModalOpen(true);
                            }}
                          >
                            <Text style={{ color: stCfg.color, fontSize: 11, fontWeight: '800' }}>{stCfg.label}</Text>
                            <ChevronDown size={10} color={stCfg.color} />
                          </TouchableOpacity>
                        ) : (
                          <View style={[styles.badge, { backgroundColor: stCfg.bg }]}>
                            <Text style={{ color: stCfg.color, fontSize: 11, fontWeight: '800' }}>{stCfg.label}</Text>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>

                {/* Comments Section */}
                <Text style={styles.sectionTitle}>التعليقات والملاحظات</Text>
                <View style={{ gap: 8, marginBottom: 80 }}>
                  {Array.isArray(selectedTask.comments) && selectedTask.comments.length > 0 ? (
                    selectedTask.comments.map((c, idx) => (
                      <View key={idx} style={styles.commentCard}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                          <Text style={{ fontSize: 12, fontWeight: '800', color: THEME.primary }}>
                            {c.adminId?.fullName || c.adminId?.username || 'عضو فريق'}
                          </Text>
                          <Text style={{ fontSize: 10, color: THEME.textMuted }}>
                            {c.createdAt ? new Date(c.createdAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : ''}
                          </Text>
                        </View>
                        <Text style={{ fontSize: 13, color: THEME.text, lineHeight: 18 }}>{c.text}</Text>
                      </View>
                    ))
                  ) : (
                    <Text style={{ fontSize: 12, color: THEME.textMuted, fontStyle: 'italic', paddingVertical: 8 }}>
                      لا توجد تعليقات حتى الآن
                    </Text>
                  )}
                </View>
              </ScrollView>
            )}

            {/* Comment Input */}
            <View style={styles.commentInputRow}>
              <TextInput
                style={styles.commentInput}
                placeholder="أضف تعليقاً..."
                placeholderTextColor={THEME.textMuted}
                value={commentText}
                onChangeText={setCommentText}
                textAlign="right"
              />
              <TouchableOpacity
                style={[styles.sendBtn, { backgroundColor: commentText.trim() ? THEME.primary : THEME.border }]}
                onPress={handleAddComment}
                disabled={!commentText.trim()}
              >
                <Send size={16} color="#FFF" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* FILTER / STATUS ACTION SHEETS */}
      <Modal visible={statusFilterOpen || priorityFilterOpen || nativeStatusModalOpen} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => {
            setStatusFilterOpen(false);
            setPriorityFilterOpen(false);
            setNativeStatusModalOpen(false);
          }}
        >
          <View style={styles.selectSheet}>
            {statusFilterOpen && ['all', 'not-started', 'in-progress', 'finished'].map(val => (
              <TouchableOpacity key={val} style={styles.selectItem} onPress={() => { setStatusFilter(val); setStatusFilterOpen(false); }}>
                <Text style={{ fontSize: 15, color: THEME.text, fontWeight: statusFilter === val ? '700' : '500' }}>
                  {val === 'all' ? 'كل الحالات' : STATUS_CONFIG[val]?.label}
                </Text>
              </TouchableOpacity>
            ))}

            {priorityFilterOpen && ['all', 'high', 'medium', 'low'].map(val => (
              <TouchableOpacity key={val} style={styles.selectItem} onPress={() => { setPriorityFilter(val); setPriorityFilterOpen(false); }}>
                <Text style={{ fontSize: 15, color: THEME.text, fontWeight: priorityFilter === val ? '700' : '500' }}>
                  {val === 'all' ? 'كل الأولويات' : PRIORITY_COLORS[val]?.label}
                </Text>
              </TouchableOpacity>
            ))}

            {nativeStatusModalOpen && ['not-started', 'in-progress', 'finished'].map(val => (
              <TouchableOpacity key={val} style={styles.selectItem} onPress={() => { handleUpdateStatus(nativeStatusTask.taskId, val); setNativeStatusModalOpen(false); }}>
                <Text style={{ fontSize: 15, color: THEME.text, fontWeight: nativeStatusTask?.currentStatus === val ? '700' : '500' }}>
                  {STATUS_CONFIG[val]?.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* TOAST */}
      {toast.visible && (
        <View style={[styles.toast, { borderLeftColor: toast.type === 'success' ? THEME.success : THEME.danger, backgroundColor: THEME.surface }]}>
          {toast.type === 'success' ? <CheckCircle2 size={18} color={THEME.success} /> : <XCircle size={18} color={THEME.danger} />}
          <Text style={{ color: THEME.text, fontSize: 14, fontWeight: '600', flex: 1 }}>{toast.message}</Text>
        </View>
      )}
    </View>
  );
}

const createStyles = (THEME) => StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },

  statsScroll: { paddingHorizontal: spacing.lg, gap: 10, flexDirection: 'row' },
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
  statValue: { fontSize: 20, fontWeight: '900', marginBottom: 2 },
  statLabel: { fontSize: 11, fontWeight: '700', color: THEME.textMuted },

  filtersContainer: { paddingHorizontal: spacing.lg, marginBottom: spacing.sm, gap: 8 },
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
  taskTitle: { fontSize: 15, fontWeight: '800' },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.full },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: THEME.bg, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.md },
  newBadge: { position: 'absolute', top: -4, right: -4, width: 12, height: 12, borderRadius: 6, backgroundColor: THEME.danger, borderWidth: 2, borderColor: THEME.surface },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: THEME.bg, height: '90%', borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, backgroundColor: THEME.surface, borderBottomWidth: 1, borderBottomColor: THEME.border },
  modalTitle: { fontSize: 18, fontWeight: '800', color: THEME.text },
  
  detailBox: { backgroundColor: THEME.surface, padding: 16, borderRadius: radius.md, borderWidth: 1, borderColor: THEME.border, marginBottom: 12 },
  detailMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: THEME.surface, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md, borderWidth: 1, borderColor: THEME.border },
  sectionTitle: { fontSize: 13, fontWeight: '800', color: THEME.textMuted, marginBottom: 8, textAlign: 'right' },
  assigneeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: THEME.surface, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: THEME.border },
  commentCard: { backgroundColor: THEME.surface, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: THEME.border, marginBottom: 8 },

  commentInputRow: { flexDirection: 'row', padding: 16, backgroundColor: THEME.surface, borderTopWidth: 1, borderTopColor: THEME.border, gap: 12 },
  commentInput: { flex: 1, backgroundColor: THEME.bg, borderRadius: 99, paddingHorizontal: 16, height: 44, color: THEME.text, borderWidth: 1, borderColor: THEME.border },
  sendBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },

  selectSheet: { backgroundColor: THEME.surface, padding: 24, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  selectItem: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: THEME.border, alignItems: 'center' },

  toast: { position: 'absolute', top: Platform.OS === 'ios' ? 50 : 20, left: 16, right: 16, borderRadius: 10, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10, borderLeftWidth: 4, elevation: 8, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8, zIndex: 9999 },
});
