import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, FlatList, StyleSheet, RefreshControl,
  TouchableOpacity, Platform
} from 'react-native';
import { galleryAccessService } from '../../src/services/services';
import { radius, shadows, spacing } from '../../src/theme/tokens';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/context/AuthContext';
import { Lock, Unlock, Camera, MapPin, CheckCircle2, XCircle, AlertCircle } from 'lucide-react-native';
import AppHeader from '../../src/components/AppHeader';
import SearchFilterBar from '../../src/components/SearchFilterBar';
import EmptyState from '../../src/components/EmptyState';
import { SkeletonCard } from '../../src/components/SkeletonLoader';

export default function GalleryAccessScreen() {
  const { THEME } = useTheme();
  const { user } = useAuth();
  const styles = useMemo(() => createStyles(THEME), [THEME]);

  const [galleries, setGalleries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState({ visible: false, message: '', type: 'success' });

  const showToast = (message, type = 'success') => {
    setToast({ visible: true, message, type });
    setTimeout(() => setToast(p => ({ ...p, visible: false })), 3000);
  };

  const fetchGalleries = useCallback(async (silent = false) => {
    if (!user) return;
    if (!silent) setLoading(true);
    try {
      const res = await galleryAccessService.getAll();
      const data = res.data?.data || res.data || [];
      setGalleries(Array.isArray(data) ? data : []);
    } catch (err) {
      showToast('فشل تحميل المعارض', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    fetchGalleries();
  }, [fetchGalleries]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchGalleries(true);
  };

  const handleToggle = async (id, currentAccess, serial) => {
    setActionLoading(id);
    try {
      await galleryAccessService.toggle(id);
      showToast(currentAccess ? `تم قفل المعرض ${serial} 🔒` : `تم فتح المعرض ${serial} 🔓`, 'success');
      // Update local state
      setGalleries(prev => prev.map(g =>
        g._id === id ? { ...g, accessEnabled: !currentAccess } : g
      ));
    } catch (err) {
      showToast('فشل تعديل صلاحية الوصول', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const filtered = useMemo(() => {
    if (!search.trim()) return galleries;
    const q = search.toLowerCase();
    return galleries.filter(g => {
      const ticket = g.ticket || {};
      return (
        (g.serialNumber || '').toLowerCase().includes(q) ||
        (ticket.hotel || '').toLowerCase().includes(q) ||
        (ticket.roomNumber || '').toLowerCase().includes(q) ||
        (ticket.clientName || '').toLowerCase().includes(q)
      );
    });
  }, [galleries, search]);

  if (!user) return null;

  return (
    <View style={[styles.container, { backgroundColor: THEME.bg }]}>
      {/* Header */}
      <AppHeader
        title="إدارة المعرض"
        subtitle="التحكم في صلاحية وصول العميل للصور"
      />

      {/* Search Bar */}
      <SearchFilterBar
        value={search}
        onChangeText={setSearch}
        placeholder="بحث برقم التذكرة أو الغرفة أو الفندق..."
      />

      {/* List */}
      {loading ? (
        <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.xs }}>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={item => item._id}
          renderItem={({ item }) => {
            const ticket = item.ticket || {};
            const isUnlocked = item.accessEnabled;
            const isLoading = actionLoading === item._id;

            return (
              <View style={[styles.card, { backgroundColor: THEME.surface, borderColor: THEME.border }]}>
                {/* Accent Top Line based on lock status */}
                <View style={{ height: 4, backgroundColor: isUnlocked ? THEME.success : THEME.danger, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg }} />
                
                <View style={{ padding: spacing.lg, gap: spacing.md }}>
                  {/* Row 1: Serial + Unlock Status Badge */}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={[styles.serial, { color: THEME.text, borderColor: THEME.border, backgroundColor: THEME.bg }]}>
                      {item.serialNumber}
                    </Text>
                    <View style={[styles.badge, { backgroundColor: isUnlocked ? THEME.success + '18' : THEME.danger + '18' }]}>
                      <Text style={{ fontSize: 11, fontWeight: '800', color: isUnlocked ? THEME.success : THEME.danger }}>
                        {isUnlocked ? 'مفتوح (Unlocked)' : 'مغلق (Locked)'}
                      </Text>
                    </View>
                  </View>

                  {/* Row 2: Location & Client */}
                  <View style={{ gap: 6 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <MapPin size={14} color={THEME.textMuted} />
                      <Text style={{ fontSize: 14, fontWeight: '800', color: THEME.text }}>
                        {ticket.hotel || 'الفندق غير محدد'}
                      </Text>
                      <Text style={{ fontSize: 13, color: THEME.textMuted }}>#{ticket.roomNumber || '—'}</Text>
                    </View>
                    {ticket.clientName ? (
                      <Text style={{ fontSize: 13, color: THEME.textMuted, paddingLeft: 20 }}>
                        العميل: {ticket.clientName}
                      </Text>
                    ) : null}
                  </View>

                  {/* Row 3: Financial Collect Info */}
                  {ticket.rest > 0 ? (
                    <View style={styles.collectContainer}>
                      <AlertCircle size={14} color={THEME.danger} />
                      <Text style={{ fontSize: 12, color: THEME.danger, fontWeight: '700', flex: 1 }}>
                        متبقي للدفع: {ticket.rest} {ticket.currency || 'USD'}
                      </Text>
                    </View>
                  ) : null}

                  {/* Row 4: Action Button */}
                  <TouchableOpacity
                    style={[
                      styles.toggleBtn,
                      { backgroundColor: isUnlocked ? THEME.danger : THEME.success }
                    ]}
                    onPress={() => handleToggle(item._id, isUnlocked, item.serialNumber)}
                    disabled={isLoading}
                    activeOpacity={0.8}
                  >
                    {isUnlocked ? (
                      <>
                        <Lock size={16} color="#FFF" />
                        <Text style={styles.toggleBtnText}>
                          قفل المعرض (Lock Access)
                        </Text>
                      </>
                    ) : (
                      <>
                        <Unlock size={16} color="#FFF" />
                        <Text style={styles.toggleBtnText}>
                          فتح المعرض (Unlock Access)
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[THEME.primary]} />}
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: 100, gap: spacing.md }}
          ListEmptyComponent={
            <EmptyState
              icon={Camera}
              title="لا توجد معارض صور متاحة"
              subtitle={search ? "لم يتم العثور على نتائج مطابقة للبحث" : "ستظهر هنا المعارض المسجلة للتذاكر فور إنشائها"}
            />
          }
        />
      )}

      {/* Toast Alert */}
      {toast.visible && (
        <View style={[styles.toast, {
          backgroundColor: THEME.surface,
          borderLeftColor: toast.type === 'success' ? THEME.success : THEME.danger,
        }]}>
          {toast.type === 'success' ? <CheckCircle2 size={18} color={THEME.success} /> : <XCircle size={18} color={THEME.danger} />}
          <Text style={{ color: THEME.text, fontSize: 14, fontWeight: '600', flex: 1 }}>{toast.message}</Text>
        </View>
      )}
    </View>
  );
}

const createStyles = (THEME) => StyleSheet.create({
  container: { flex: 1 },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    ...shadows.sm,
  },
  serial: {
    fontFamily: 'monospace',
    fontSize: 12,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  collectContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.danger + '0f',
    borderWidth: 1,
    borderColor: THEME.danger + '26',
    borderRadius: radius.md,
    padding: 10,
  },
  toggleBtn: {
    borderRadius: radius.md,
    height: 44,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
    ...shadows.sm,
  },
  toggleBtnText: { color: '#FFF', fontSize: 13, fontWeight: '800' },
  toast: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 20,
    left: 16, right: 16,
    borderRadius: 10,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderLeftWidth: 4,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    zIndex: 9999,
  },
});
