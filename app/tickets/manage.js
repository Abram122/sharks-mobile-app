import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  TextInput, Modal, ActivityIndicator, RefreshControl, ScrollView, Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import {
  ticketService, tourService, paymentMethodService,
  supplierService, photographerService
} from '../../src/services/services';
import {
  Filter, Search, Eye, Trash2, X, AlertCircle, Edit3, Printer, ChevronLeft, FileText
} from 'lucide-react-native';
import { radius, typography, spacing, shadows } from '../../src/theme/tokens';
import { blePrinter } from '../../src/services/blePrinter';
import DrawerMenu from '../../src/components/DrawerMenu';

export default function ManageTicketsScreen() {
  const { user } = useAuth();
  const { THEME } = useTheme();
  const router = useRouter();

  const isSuperAdmin = (user?.role || user?.admin?.role) === 'super-admin' || (user?.role || user?.admin?.role) === 'superadmin';

  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Metadata dropdowns
  const [tours, setTours] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [photographers, setPhotographers] = useState([]);

  // Filters state
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTour, setSelectedTour] = useState('');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState('');
  const [selectedPhotographer, setSelectedPhotographer] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');

  // Selected Ticket for details & editing
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [editingTicket, setEditingTicket] = useState(null);
  const [editCustomerName, setEditCustomerName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [updating, setUpdating] = useState(false);

  // Pagination
  const PAGE_SIZE = 20;
  const [page, setPage] = useState(1);

  useEffect(() => {
    fetchMetadata();
    fetchTickets();
  }, []);

  const fetchMetadata = async () => {
    try {
      const [tRes, pRes, sRes, phRes] = await Promise.all([
        tourService.getAll().catch(() => ({ data: [] })),
        paymentMethodService.getAll().catch(() => ({ data: [] })),
        supplierService.getAll().catch(() => ({ data: [] })),
        photographerService.getAll().catch(() => ({ data: [] }))
      ]);
      const getArray = (res) => (Array.isArray(res.data) ? res.data : res.data?.data || []);
      setTours(getArray(tRes));
      setPaymentMethods(getArray(pRes));
      setSuppliers(getArray(sRes));
      setPhotographers(getArray(phRes).filter(p => !p.partiallyRemoved && p.status === 'Active'));
    } catch (err) {
      console.warn('Error fetching filter metadata:', err);
    }
  };

  const fetchTickets = async () => {
    setLoading(true);
    try {
      const params = {};
      if (selectedDate) params.date = selectedDate;
      if (selectedTour) params.tourId = selectedTour;
      if (selectedPaymentMethod) params.paymentMethodId = selectedPaymentMethod;
      if (selectedSupplier) params.supplierId = selectedSupplier;
      if (selectedPhotographer) params.photographerId = selectedPhotographer;
      if (selectedStatus) params.status = selectedStatus;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const res = await ticketService.getAll(params);
      const rawData = res.data?.data || res.data || [];
      let flatList = [];
      if (Array.isArray(rawData)) {
        if (rawData.length > 0 && rawData[0].tickets && Array.isArray(rawData[0].tickets)) {
          flatList = rawData.flatMap((group) =>
            group.tickets.map((t) => ({
              ...t,
              tour: group.trip || t.tour,
              tourName: group.trip?.name || t.tourName || t.tour?.name
            }))
          );
        } else {
          flatList = rawData;
        }
      }
      setTickets(flatList);
    } catch (err) {
      Alert.alert('خطأ', err.response?.data?.message || 'فشل في تحميل التذاكر');
    } finally {
      setLoading(false);
      setRefreshing(false);
      setPage(1); // reset to first page on new data
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchTickets();
  };

  const resetFilters = () => {
    setSelectedDate('');
    setSelectedTour('');
    setSelectedPaymentMethod('');
    setSelectedSupplier('');
    setSelectedPhotographer('');
    setSelectedStatus('');
    setSearchQuery('');
    setFilterModalOpen(false);
    fetchTickets();
  };

  const applyFilters = () => {
    setFilterModalOpen(false);
    fetchTickets();
  };

  const handleDeleteTicket = (id) => {
    Alert.alert('حذف التذكرة', 'هل أنت متأكد من حذف هذه التذكرة؟', [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'حذف',
        style: 'destructive',
        onPress: async () => {
          try {
            await ticketService.delete(id);
            Alert.alert('تم الحذف', 'تم حذف التذكرة بنجاح');
            fetchTickets();
          } catch (err) {
            Alert.alert('خطأ', err.response?.data?.message || 'فشل حذف التذكرة');
          }
        }
      }
    ]);
  };

  const openEditTicketModal = (ticket) => {
    setEditingTicket(ticket);
    setEditCustomerName(ticket.clientName || ticket.customerName || ticket.client?.name || '');
    setEditPrice(ticket.price?.toString() || ticket.totalAmount?.toString() || '0');
  };

  const handleSaveTicketEdit = async () => {
    if (!editingTicket) return;
    setUpdating(true);
    try {
      await ticketService.update(editingTicket.id || editingTicket._id, {
        clientName: editCustomerName,
        customerName: editCustomerName,
        price: Number(editPrice)
      });
      Alert.alert('نجاح', 'تم تعديل بيانات التذكرة بنجاح');
      setEditingTicket(null);
      fetchTickets();
    } catch (err) {
      Alert.alert('خطأ', err.response?.data?.message || 'فشل تعديل التذكرة');
    } finally {
      setUpdating(false);
    }
  };

  const handlePrintTicket = async (ticket) => {
    try {
      const savedId = await blePrinter.getSavedPrinterId();
      if (!savedId) {
        Alert.alert(
          '⚠️ لا توجد طابعة محفوظة',
          'يرجى فتح أي تذكرة من الصفحة الرئيسية، الضغط على طباعة، واختيار طابعة بلوتوث. سيتم حفظها تلقائياً.'
        );
        return;
      }
      await blePrinter.print(ticket, savedId, 'en');
      Alert.alert('✅ تم الإرسال', 'تم إرسال التذكرة للطباعة بنجاح');
    } catch (err) {
      Alert.alert('خطأ في الطباعة', err.message || 'فشل الاتصال بالطابعة. تأكد من تشغيل البلوتوث والطابعة مقترنة.');
    }
  };

  // Currency Totals calculation
  const totals = tickets.reduce((acc, t) => {
    const currency = t.currency || 'USD';
    const amount = Number(t.price || t.totalAmount || 0);
    acc[currency] = (acc[currency] || 0) + amount;
    return acc;
  }, {});

  if (!isSuperAdmin) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: THEME.background }]} edges={['top']}>
        <View style={styles.center}>
          <AlertCircle size={48} color={THEME.danger} />
          <Text style={[styles.unauthText, { color: THEME.text }]}>عذراً، هذه الصفحة مخصصة لمدير النظام (Super Admin) فقط.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: THEME.background }} edges={['top']}>
      {/* STANDARD APP HEADER */}
      <View style={[styles.headerContainer, { backgroundColor: THEME.surface, borderBottomColor: THEME.border }]}>
        <View style={styles.headerRow}>
          <View style={styles.headerTitleContainer}>
            <FileText color={THEME.primary} size={24} />
            <Text style={[styles.headerTitle, { color: THEME.text }]}>إدارة التذاكر</Text>
          </View>

          <View style={styles.headerActions}>
            <DrawerMenu />
            <TouchableOpacity onPress={() => router.back()} style={[styles.backBtn, { backgroundColor: THEME.background }]}>
              <ChevronLeft size={20} color={THEME.text} />
            </TouchableOpacity>
          </View>
        </View>
        <Text style={[styles.headerSubtitle, { color: THEME.textMuted }]}>عرض التذاكر المالية وتصفية الحسابات والطباعة</Text>
      </View>

      {/* Search and Filter Control Card */}
      <View style={[styles.controlCard, { backgroundColor: THEME.surface, borderBottomColor: THEME.border }]}>
        <View style={styles.searchRow}>
          <View style={[styles.searchInputContainer, { backgroundColor: THEME.background, borderColor: THEME.border }]}>
            <Search size={18} color={THEME.textMuted} />
            <TextInput
              style={[styles.searchInput, { color: THEME.text }]}
              placeholder="بحث برقم التذكرة أو اسم العميل..."
              placeholderTextColor={THEME.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={fetchTickets}
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => { setSearchQuery(''); fetchTickets(); }}>
                <X size={16} color={THEME.textMuted} />
              </TouchableOpacity>
            ) : null}
          </View>

          <TouchableOpacity
            style={[styles.iconBtn, { backgroundColor: THEME.primary + '15', borderColor: THEME.primary }]}
            onPress={() => setFilterModalOpen(true)}
          >
            <Filter size={20} color={THEME.primary} />
          </TouchableOpacity>
        </View>

        {/* Currency Summary Chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.summaryRow}>
          <View style={[styles.summaryChip, { backgroundColor: THEME.primary + '15' }]}>
            <Text style={[styles.summaryLabel, { color: THEME.primary }]}>العدد الكلي: {tickets.length}</Text>
          </View>
          {Object.entries(totals).map(([curr, sum]) => (
            <View key={curr} style={[styles.summaryChip, { backgroundColor: THEME.success + '15' }]}>
              <Text style={[styles.summaryValue, { color: THEME.success }]}>
                {curr}: {sum.toLocaleString()}
              </Text>
            </View>
          ))}
        </ScrollView>
      </View>

      {/* Ticket List */}
      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={THEME.primary} />
          <Text style={{ marginTop: 8, color: THEME.textMuted }}>جاري تحميل التذاكر...</Text>
        </View>
      ) : (
        <FlatList
          data={tickets.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)}
          keyExtractor={(item) => item.id?.toString() || item._id?.toString() || item.serialNumber?.toString() || Math.random().toString()}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[THEME.primary]} />}
          contentContainerStyle={{ padding: spacing.md }}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={{ color: THEME.textMuted, fontSize: typography.base }}>لا توجد تذاكر مطابقة للفلاتر الحالية</Text>
            </View>
          }
          ListFooterComponent={
            tickets.length > PAGE_SIZE ? (
              <View style={styles.paginationBar}>
                <TouchableOpacity
                  style={[styles.pageBtn, { opacity: page <= 1 ? 0.3 : 1 }]}
                  onPress={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page <= 1}
                >
                  <Text style={[styles.pageBtnText, { color: THEME.primary }]}>← السابق</Text>
                </TouchableOpacity>
                <View style={[styles.pageInfo, { backgroundColor: THEME.primary + '15' }]}>
                  <Text style={[styles.pageInfoText, { color: THEME.primary }]}>
                    {page} / {Math.ceil(tickets.length / PAGE_SIZE)}
                  </Text>
                  <Text style={[styles.pageTotalText, { color: THEME.textMuted }]}>
                    ({tickets.length} تذكرة)
                  </Text>
                </View>
                <TouchableOpacity
                  style={[styles.pageBtn, { opacity: page >= Math.ceil(tickets.length / PAGE_SIZE) ? 0.3 : 1 }]}
                  onPress={() => setPage(p => Math.min(Math.ceil(tickets.length / PAGE_SIZE), p + 1))}
                  disabled={page >= Math.ceil(tickets.length / PAGE_SIZE)}
                >
                  <Text style={[styles.pageBtnText, { color: THEME.primary }]}>التالي →</Text>
                </TouchableOpacity>
              </View>
            ) : null
          }
          renderItem={({ item }) => {
            const ticketSerial = item.serialNumber || item.ticketNumber || item.ticketId || item.id || item._id || '---';
            const clientName = item.clientName || item.customerName || item.client?.name || item.name || 'عميل بدون اسم';
            const tourName = item.tour?.name || item.tourId?.name || item.tourName || 'عام';
            const photographerName = item.photographer?.nickName || item.photographer?.name || item.photographerName || (item.photographers && item.photographers[0]?.name) || 'غير محدد';
            const supplierName = item.supplier?.name || item.supplierId?.name || item.supplierName || 'مباشر';
            const rawDate = item.date || item.createdAt || '';
            const displayDate = rawDate ? rawDate.substring(0, 10) : 'غ/م';

            return (
              <TouchableOpacity
                style={[styles.ticketCard, { backgroundColor: THEME.surface, borderColor: THEME.border }]}
                onPress={() => setSelectedTicket(item)}
              >
                <View style={styles.ticketHeader}>
                  <Text style={[styles.ticketId, { color: THEME.primary }]}>تذكرة #{ticketSerial}</Text>
                  <View style={[styles.statusBadge, { backgroundColor: item.status === 'cancelled' ? THEME.danger + '20' : THEME.success + '20' }]}>
                    <Text style={{ color: item.status === 'cancelled' ? THEME.danger : THEME.success, fontWeight: '800', fontSize: 11 }}>
                      {item.status === 'cancelled' ? 'ملغاة' : 'نشطة'}
                    </Text>
                  </View>
                </View>

                <View style={styles.ticketBody}>
                  <Text style={[styles.customerName, { color: THEME.text }]}>{clientName}</Text>
                  <Text style={[styles.ticketSub, { color: THEME.textMuted }]}>
                    الرحلة: <Text style={{ color: THEME.text, fontWeight: '600' }}>{tourName}</Text>
                    {'  |  '}
                    المصور: <Text style={{ color: THEME.text, fontWeight: '600' }}>{photographerName}</Text>
                  </Text>
                  <Text style={[styles.ticketSub, { color: THEME.textMuted }]}>
                    المورد: <Text style={{ color: THEME.text, fontWeight: '600' }}>{supplierName}</Text>
                    {'  |  '}
                    التاريخ: <Text style={{ color: THEME.text, fontWeight: '600' }}>{displayDate}</Text>
                  </Text>
                </View>

                <View style={[styles.ticketFooter, { borderTopColor: THEME.border }]}>
                  <Text style={[styles.priceText, { color: THEME.success }]}>
                    {item.price || item.totalAmount || 0} {item.currency || 'USD'}
                  </Text>
                  <View
                    style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}
                    onStartShouldSetResponder={() => true}
                  >
                    <TouchableOpacity
                      onPress={(e) => { e.stopPropagation?.(); handlePrintTicket(item); }}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Printer size={18} color={THEME.text} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={(e) => { e.stopPropagation?.(); openEditTicketModal(item); }}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Edit3 size={18} color={THEME.primary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={(e) => { e.stopPropagation?.(); setSelectedTicket(item); }}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Eye size={18} color={THEME.primary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={(e) => { e.stopPropagation?.(); handleDeleteTicket(item.id || item._id); }}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Trash2 size={18} color={THEME.danger} />
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* Filter Modal */}
      <Modal visible={filterModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: THEME.surface }]}>
            <View style={[styles.modalHeader, { borderBottomColor: THEME.border }]}>
              <Text style={[styles.modalTitle, { color: THEME.text }]}>تصفية التذاكر المالية</Text>
              <TouchableOpacity onPress={() => setFilterModalOpen(false)}>
                <X size={24} color={THEME.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ padding: spacing.md }}>
              <Text style={[styles.filterLabel, { color: THEME.text }]}>تاريخ التذكرة (YYYY-MM-DD):</Text>
              <TextInput
                style={[styles.input, { backgroundColor: THEME.background, color: THEME.text, borderColor: THEME.border }]}
                placeholder="2026-08-01"
                placeholderTextColor={THEME.textMuted}
                value={selectedDate}
                onChangeText={setSelectedDate}
              />

              {/* Status filter */}
              <Text style={[styles.filterLabel, { color: THEME.text, marginTop: 12 }]}>الحالة:</Text>
              <View style={styles.chipRow}>
                {['', 'active', 'cancelled'].map((st) => (
                  <TouchableOpacity
                    key={st}
                    style={[
                      styles.chip,
                      { backgroundColor: selectedStatus === st ? THEME.primary : THEME.background, borderColor: THEME.border }
                    ]}
                    onPress={() => setSelectedStatus(st)}
                  >
                    <Text style={{ color: selectedStatus === st ? '#fff' : THEME.text, fontSize: 12, fontWeight: '700' }}>
                      {st === '' ? 'الكل' : st === 'active' ? 'نشطة' : 'ملغاة'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Tour filter */}
              <Text style={[styles.filterLabel, { color: THEME.text, marginTop: 12 }]}>الرحلة / الجولة:</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
                <TouchableOpacity
                  style={[styles.chip, { backgroundColor: !selectedTour ? THEME.primary : THEME.background, borderColor: THEME.border }]}
                  onPress={() => setSelectedTour('')}
                >
                  <Text style={{ color: !selectedTour ? '#fff' : THEME.text, fontSize: 12 }}>الكل</Text>
                </TouchableOpacity>
                {tours.map((t) => (
                  <TouchableOpacity
                    key={t.id || t._id}
                    style={[styles.chip, { backgroundColor: selectedTour === (t.id || t._id) ? THEME.primary : THEME.background, borderColor: THEME.border }]}
                    onPress={() => setSelectedTour(t.id || t._id)}
                  >
                    <Text style={{ color: selectedTour === (t.id || t._id) ? '#fff' : THEME.text, fontSize: 12 }}>{t.name}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </ScrollView>

            <View style={[styles.modalFooter, { borderTopColor: THEME.border }]}>
              <TouchableOpacity style={[styles.btn, { backgroundColor: THEME.background }]} onPress={resetFilters}>
                <Text style={{ color: THEME.text, fontWeight: '700' }}>إعادة ضبط</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btn, { backgroundColor: THEME.primary }]} onPress={applyFilters}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>تطبيق الفلاتر</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Ticket Modal */}
      <Modal visible={!!editingTicket} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: THEME.surface }]}>
            <View style={[styles.modalHeader, { borderBottomColor: THEME.border }]}>
              <Text style={[styles.modalTitle, { color: THEME.text }]}>تعديل التذكرة #{editingTicket?.serialNumber || editingTicket?.ticketNumber || editingTicket?.id}</Text>
              <TouchableOpacity onPress={() => setEditingTicket(null)}>
                <X size={24} color={THEME.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={{ padding: spacing.md }}>
              <Text style={[styles.filterLabel, { color: THEME.text }]}>اسم العميل:</Text>
              <TextInput
                style={[styles.input, { backgroundColor: THEME.background, color: THEME.text, borderColor: THEME.border }]}
                value={editCustomerName}
                onChangeText={setEditCustomerName}
              />

              <Text style={[styles.filterLabel, { color: THEME.text, marginTop: 12 }]}>السعر / المبلغ:</Text>
              <TextInput
                style={[styles.input, { backgroundColor: THEME.background, color: THEME.text, borderColor: THEME.border }]}
                keyboardType="numeric"
                value={editPrice}
                onChangeText={setEditPrice}
              />
            </View>

            <View style={[styles.modalFooter, { borderTopColor: THEME.border }]}>
              <TouchableOpacity style={[styles.btn, { backgroundColor: THEME.background }]} onPress={() => setEditingTicket(null)}>
                <Text style={{ color: THEME.text, fontWeight: '700' }}>إلغاء</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btn, { backgroundColor: THEME.primary }]} onPress={handleSaveTicketEdit} disabled={updating}>
                {updating ? <ActivityIndicator color="#fff" size="small" /> : <Text style={{ color: '#fff', fontWeight: '700' }}>حفظ التعديلات</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Ticket Details Modal */}
      <Modal visible={!!selectedTicket} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: THEME.surface }]}>
            <View style={[styles.modalHeader, { borderBottomColor: THEME.border }]}>
              <Text style={[styles.modalTitle, { color: THEME.text }]}>تفاصيل التذكرة #{selectedTicket?.serialNumber || selectedTicket?.ticketNumber || selectedTicket?.id}</Text>
              <TouchableOpacity onPress={() => setSelectedTicket(null)}>
                <X size={24} color={THEME.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ padding: spacing.md }}>
              <Text style={[styles.detailRow, { color: THEME.text }]}>العميل: {selectedTicket?.clientName || selectedTicket?.customerName || selectedTicket?.client?.name || 'غير مسمى'}</Text>
              <Text style={[styles.detailRow, { color: THEME.text }]}>الهاتف: {selectedTicket?.clientPhone || selectedTicket?.phone || 'غ/م'}</Text>
              <Text style={[styles.detailRow, { color: THEME.text }]}>الرحلة: {selectedTicket?.tour?.name || selectedTicket?.tourName || 'عام'}</Text>
              <Text style={[styles.detailRow, { color: THEME.text }]}>المبلغ: {selectedTicket?.price || selectedTicket?.totalAmount} {selectedTicket?.currency}</Text>
              <Text style={[styles.detailRow, { color: THEME.text }]}>طريقة الدفع: {selectedTicket?.paymentMethod?.name || selectedTicket?.paymentMethod || 'كاش'}</Text>
              <Text style={[styles.detailRow, { color: THEME.text }]}>التاريخ: {selectedTicket?.date || selectedTicket?.createdAt}</Text>
            </ScrollView>

            <View style={[styles.modalFooter, { borderTopColor: THEME.border }]}>
              <TouchableOpacity style={[styles.btn, { backgroundColor: THEME.primary }]} onPress={() => setSelectedTicket(null)}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>إإغلاق</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  unauthText: { marginTop: 12, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  headerContainer: { paddingHorizontal: spacing.md, paddingVertical: 12, borderBottomWidth: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitleContainer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerTitle: { fontSize: typography.lg, fontWeight: '900' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: { width: 36, height: 36, borderRadius: radius.md, justifyContent: 'center', alignItems: 'center' },
  headerSubtitle: { fontSize: 12, marginTop: 4, fontWeight: '500' },
  controlCard: { padding: spacing.md, borderBottomWidth: 1 },
  searchRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  searchInputContainer: { flex: 1, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 10, height: 44 },
  searchInput: { flex: 1, marginHorizontal: 8, fontSize: typography.base },
  iconBtn: { width: 44, height: 44, borderRadius: radius.md, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  summaryRow: { flexDirection: 'row', marginTop: 10 },
  summaryChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginRight: 8 },
  summaryLabel: { fontSize: 12, fontWeight: '700' },
  summaryValue: { fontSize: 12, fontWeight: '800' },
  ticketCard: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md, ...shadows.sm },
  ticketHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ticketId: { fontWeight: '900', fontSize: typography.base },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  ticketBody: { marginVertical: 8 },
  customerName: { fontSize: typography.base, fontWeight: '800' },
  ticketSub: { fontSize: 12, marginTop: 3 },
  ticketFooter: { borderTopWidth: 1, paddingTop: 10, marginTop: 6, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  priceText: { fontWeight: '900', fontSize: typography.base },
  emptyContainer: { alignItems: 'center', paddingVertical: 40 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '80%', paddingBottom: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, borderBottomWidth: 1 },
  modalTitle: { fontSize: typography.lg, fontWeight: '800' },
  filterLabel: { fontSize: typography.sm, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: radius.md, padding: 10, marginTop: 6, fontSize: typography.base },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  chip: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  modalFooter: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, padding: spacing.md, borderTopWidth: 1 },
  btn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.md, justifyContent: 'center', alignItems: 'center' },
  detailRow: { fontSize: typography.base, marginVertical: 6, fontWeight: '600' },
  paginationBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: spacing.md, marginTop: 4, marginBottom: 8 },
  pageBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.md },
  pageBtnText: { fontWeight: '800', fontSize: typography.sm },
  pageInfo: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.md },
  pageInfoText: { fontWeight: '900', fontSize: typography.base },
  pageTotalText: { fontSize: 11, fontWeight: '600' },
});
