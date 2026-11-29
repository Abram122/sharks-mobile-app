import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, FlatList, StyleSheet, ActivityIndicator, RefreshControl,
  TouchableOpacity, TextInput, Platform, Alert
} from 'react-native';
import { galleryAccessService } from '../../src/services/services';
import { radius, typography, shadows, spacing } from '../../src/theme/tokens';
import { useTheme } from '../../src/context/ThemeContext';
import { Search, Lock, Unlock, Camera, MapPin, CreditCard, CheckCircle2, XCircle } from 'lucide-react-native';
import AppHeader from '../../src/components/AppHeader';

export default function GalleryAccessScreen() {
  const { THEME } = useTheme();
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
    if (!silent) setLoading(true);
    try {
      const res = await galleryAccessService.getAll();
      const data = res.data?.data || res.data || [];
      setGalleries(Array.isArray(data) ? data : []);
    } catch (err) {
      showToast('Failed to load galleries', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchGalleries();
  }, [fetchGalleries]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchGalleries(true);
  };

  const executeToggle = async (id, targetAccess, serial) => {
    setActionLoading(id);
    try {
      const res = await galleryAccessService.toggle(id, targetAccess);
      const authoritativeAccess = res?.data?.data?.accessEnabled ?? targetAccess;
      const updatedTicket = res?.data?.data?.ticket;
      showToast(authoritativeAccess ? `تم فتح المعرض #${serial} 🔓` : `تم قفل المعرض #${serial} 🔒`, 'success');
      // Update local state (including rest status if unlocked)
      setGalleries(prev => prev.map(g =>
        g._id === id
          ? {
              ...g,
              accessEnabled: authoritativeAccess,
              ticket: updatedTicket && g.ticket
                ? { ...g.ticket, ...updatedTicket }
                : g.ticket
            }
          : g
      ));
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update access', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggle = (id, currentAccess, serial) => {
    const targetAccess = !currentAccess;
    Alert.alert(
      targetAccess ? 'تأكيد فتح المعرض' : 'تأكيد قفل المعرض',
      targetAccess
        ? `هل أنت متأكد من رغبتك في فتح المعرض للتذكرة #${serial}؟`
        : `هل أنت متأكد من رغبتك في قفل المعرض للتذكرة #${serial}؟ لن يتمكن العميل من الوصول إلى صوره.`,
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: targetAccess ? 'فتح المعرض' : 'قفل المعرض',
          style: targetAccess ? 'default' : 'destructive',
          onPress: () => executeToggle(id, targetAccess, serial),
        },
      ]
    );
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

  return (
    <View style={[styles.container, { backgroundColor: THEME.bg }]}>
      {/* Header */}
      <AppHeader title="إدارة المعرض" subtitle={`${filtered.length} active galleries`} />

      {/* Search Bar */}
      <View style={[styles.searchBar, { backgroundColor: THEME.surface, borderColor: THEME.border }]}>
        <Search size={16} color={THEME.textMuted} />
        <TextInput
          style={[styles.searchInput, { color: THEME.text }]}
          placeholder="بحث برقم التذكرة أو الغرفة أو الفندق..."
          placeholderTextColor={THEME.textMuted}
          value={search}
          onChangeText={setSearch}
          textAlign="right"
          scrollEnabled={false}
          multiline={false}
        />
      </View>

      {/* List */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={THEME.primary} />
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
                <View style={{ height: 4, backgroundColor: isUnlocked ? '#10B981' : '#EF4444', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg }} />
                
                <View style={{ padding: 16, gap: 12 }}>
                  {/* Row 1: Serial + Unlock Status Badge */}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={[styles.serial, { color: THEME.text, borderColor: THEME.border }]}>
                      {item.serialNumber}
                    </Text>
                    <View style={[styles.badge, { backgroundColor: isUnlocked ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)' }]}>
                      <Text style={{ fontSize: 11, fontWeight: '800', color: isUnlocked ? '#10B981' : '#EF4444' }}>
                        {isUnlocked ? 'مفتوح (Unlocked)' : 'مغلق (Locked)'}
                      </Text>
                    </View>
                  </View>

                  {/* Row 2: Location & Client */}
                  <View style={{ gap: 6 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <MapPin size={14} color={THEME.textMuted} />
                      <Text style={{ fontSize: 14, fontWeight: '800', color: THEME.text }}>
                        {ticket.hotel || 'UNKNOWN HOTEL'}
                      </Text>
                      <Text style={{ fontSize: 13, color: THEME.textMuted }}>#{ticket.roomNumber || '—'}</Text>
                    </View>
                    {ticket.clientName ? (
                      <Text style={{ fontSize: 13, color: THEME.textMuted, paddingLeft: 20 }}>
                        Guest: {ticket.clientName}
                      </Text>
                    ) : null}
                  </View>

                  {/* Row 3: Financial Collect Info */}
                  {ticket.rest > 0 ? (
                    <View style={styles.collectContainer}>
                      <CreditCard size={14} color="#EF4444" />
                      <Text style={{ fontSize: 12, color: '#EF4444', fontWeight: '800' }}>
                        Rest: {ticket.rest} {ticket.currency || 'USD'}
                      </Text>
                    </View>
                  ) : (
                    <View style={[styles.collectContainer, { backgroundColor: 'rgba(16,185,129,0.06)', borderColor: 'rgba(16,185,129,0.12)' }]}>
                      <CheckCircle2 size={14} color="#10B981" />
                      <Text style={{ fontSize: 12, color: '#10B981', fontWeight: '800' }}>
                        مدفوع بالكامل (Fully Paid)
                      </Text>
                    </View>
                  )}

                  {/* Action Button */}
                  <TouchableOpacity
                    style={[
                      styles.toggleBtn,
                      { backgroundColor: isUnlocked ? '#EF4444' : '#10B981' }
                    ]}
                    onPress={() => handleToggle(item._id, isUnlocked, item.serialNumber)}
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <ActivityIndicator color="#FFF" size="small" />
                    ) : (
                      <>
                        {isUnlocked ? <Lock size={16} color="#FFF" /> : <Unlock size={16} color="#FFF" />}
                        <Text style={styles.toggleBtnText}>
                          {isUnlocked ? 'قفل المعرض (Lock Access)' : 'فتح المعرض (Unlock Access)'}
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
            <View style={styles.empty}>
              <Camera size={40} color={THEME.textMuted} />
              <Text style={{ color: THEME.textMuted, marginTop: 10, fontWeight: '600' }}>
                لا توجد معارض صور متاحة
              </Text>
            </View>
          }
        />
      )}

      {/* Toast Alert */}
      {toast.visible && (
        <View style={[styles.toast, {
          backgroundColor: THEME.surface,
          borderLeftColor: toast.type === 'success' ? '#10B981' : '#EF4444',
        }]}>
          {toast.type === 'success' ? <CheckCircle2 size={18} color="#10B981" /> : <XCircle size={18} color="#EF4444" />}
          <Text style={{ color: THEME.text, fontSize: 14, fontWeight: '600', flex: 1 }}>{toast.message}</Text>
        </View>
      )}
    </View>
  );
}

const createStyles = (THEME) => StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    margin: spacing.lg,
    marginBottom: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...shadows.sm,
  },
  headerIcon: {
    width: 44, height: 44, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center',
  },
  headerTitle: { fontSize: typography.lg, fontWeight: '900' },
  refreshBtn: {
    width: 36, height: 36, borderRadius: 10,
    justifyContent: 'center', alignItems: 'center',
    backgroundColor: THEME.bg,
  },
  searchBar: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    height: 44,
  },
  searchInput: { flex: 1, height: '100%', paddingVertical: 0, fontSize: 14, fontWeight: '500', textAlign: 'right' },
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
    backgroundColor: THEME.bg,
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
    backgroundColor: 'rgba(239,68,68,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.12)',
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
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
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
