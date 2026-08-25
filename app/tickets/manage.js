import React, { useState, useEffect, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  TextInput, Modal, ActivityIndicator, RefreshControl, ScrollView,
  Alert, Platform, KeyboardAvoidingView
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
  Filter, Search, Eye, Trash2, X, AlertCircle, Edit3,
  Printer, FileText, Ship, Calendar, Clock, MapPin,
  Building2, ChevronDown, ChevronUp, Check, RotateCcw, Anchor
} from 'lucide-react-native';
import { radius, typography, spacing, shadows } from '../../src/theme/tokens';
import UniversalBottomNav from '../../src/components/UniversalBottomNav';
import { blePrinter } from '../../src/services/blePrinter';
import SubHeader from '../../src/components/SubHeader';
import { getCachedFormData, cacheFormData } from '../../src/services/offlineStorage';

/**
 * Robust non-nested Searchable Select Dropdown
 * avoids nested Native Modal crashes on Android/iOS
 */
function InlineSearchSelect({ label, placeholder, value, options = [], onSelect, THEME }) {
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState('');

  const safeOptions = Array.isArray(options) ? options : [];
  const selectedOpt = safeOptions.find(o => String(o?.value ?? '') === String(value ?? ''));

  const filtered = useMemo(() => {
    const q = (search || '').trim().toLowerCase();
    if (!q) return safeOptions;
    return safeOptions.filter(o => {
      const lbl = String(o?.label || '').toLowerCase();
      return lbl.includes(q);
    });
  }, [safeOptions, search]);

  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={[styles.selectLabel, { color: THEME.text }]}>{label}</Text>
      <TouchableOpacity
        style={[
          styles.modalInput,
          {
            backgroundColor: THEME.background,
            borderColor: expanded ? THEME.primary : THEME.border,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 12
          }
        ]}
        activeOpacity={0.7}
        onPress={() => {
          setSearch('');
          setExpanded(prev => !prev);
        }}
      >
        <Text
          style={{
            color: selectedOpt?.value !== '' && selectedOpt ? THEME.text : THEME.textMuted,
            fontSize: typography.sm,
            fontWeight: '700',
            flex: 1,
            textAlign: 'right'
          }}
          numberOfLines={1}
        >
          {selectedOpt ? selectedOpt.label : placeholder}
        </Text>
        {expanded ? <ChevronUp size={16} color={THEME.primary} /> : <ChevronDown size={16} color={THEME.textMuted} />}
      </TouchableOpacity>

      {expanded && (
        <View style={[styles.dropdownContainer, { backgroundColor: THEME.background, borderColor: THEME.primary }]}>
          {safeOptions.length > 4 && (
            <View style={[styles.dropdownSearchBox, { borderBottomColor: THEME.border }]}>
              <Search size={14} color={THEME.textMuted} />
              <TextInput
                style={[styles.dropdownSearchInput, { color: THEME.text }]}
                placeholder="ابحث هنا..."
                placeholderTextColor={THEME.textMuted}
                value={search}
                onChangeText={setSearch}
                autoCorrect={false}
              />
              {search ? (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <X size={14} color={THEME.textMuted} />
                </TouchableOpacity>
              ) : null}
            </View>
          )}

          <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled showsVerticalScrollIndicator={true}>
            {filtered.length === 0 ? (
              <Text style={[styles.noResultText, { color: THEME.textMuted }]}>لا توجد نتائج مطابقة</Text>
            ) : (
              filtered.map((opt, oIdx) => {
                const isSelected = String(opt?.value ?? '') === String(value ?? '');
                return (
                  <TouchableOpacity
                    key={String(opt?.value ?? oIdx)}
                    style={[
                      styles.dropdownOption,
                      {
                        backgroundColor: isSelected ? THEME.primary + '20' : 'transparent',
                        borderBottomColor: THEME.border + '30'
                      }
                    ]}
                    onPress={() => {
                      onSelect(opt.value);
                      setExpanded(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.dropdownOptionText,
                        {
                          color: isSelected ? THEME.primary : THEME.text,
                          fontWeight: isSelected ? '800' : '600'
                        }
                      ]}
                    >
                      {opt.label}
                    </Text>
                    {isSelected && <Check size={16} color={THEME.primary} />}
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

export default function ManageTicketsScreen() {
  const { user } = useAuth();
  const { THEME } = useTheme();
  const router = useRouter();

  const isSuperAdmin = (user?.role || user?.admin?.role) === 'super-admin' || (user?.role || user?.admin?.role) === 'superadmin' || user?.role === 'accountant';

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Grouped trip tickets data from server
  const [tripGroups, setTripGroups] = useState([]);
  const [globalTotals, setGlobalTotals] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, totalTickets: 0 });

  // Filter state
  const [dateFilter, setDateFilter] = useState('today'); // 'today', 'yesterday', 'tomorrow', 'custom', 'range', 'all', 'rest'
  const [customDate, setCustomDate] = useState(new Date().toLocaleDateString('en-CA'));
  const [startDate, setStartDate] = useState(new Date().toLocaleDateString('en-CA'));
  const [endDate, setEndDate] = useState(new Date().toLocaleDateString('en-CA'));
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);

  // Advanced filter modal state
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [tours, setTours] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [photographers, setPhotographers] = useState([]);

  const [selectedTour, setSelectedTour] = useState('');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState('');
  const [selectedPhotographer, setSelectedPhotographer] = useState('');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');

  // Expanded trip groups state
  const [expandedTrips, setExpandedTrips] = useState({});

  // Modals state
  const [viewTicket, setViewTicket] = useState(null);
  const [editingTicket, setEditingTicket] = useState(null);
  const [editClientName, setEditClientName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    fetchMetadata();
  }, []);

  useEffect(() => {
    fetchTickets(1);
  }, [dateFilter]);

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

  const fetchTickets = async (targetPage = page) => {
    setLoading(true);
    const cacheKey = `admin_tickets_${dateFilter}_${customDate}_${startDate}_${endDate}_p${targetPage}`;

    // 1. Try loading cached tickets for fast initial display
    try {
      const cached = await getCachedFormData(cacheKey);
      if (cached && cached.data) {
        setTripGroups(cached.data);
        if (cached.globalTotals) setGlobalTotals(cached.globalTotals);
        if (cached.pagination) setPagination(cached.pagination);
      }
    } catch (e) {}

    try {
      const params = {
        page: targetPage,
        limit: 50,
      };

      if (dateFilter === 'today' || dateFilter === 'yesterday' || dateFilter === 'tomorrow' || dateFilter === 'rest' || dateFilter === 'all') {
        params.dateFilter = dateFilter;
      } else if (dateFilter === 'custom' && customDate) {
        params.deliveryDate = customDate;
      } else if (dateFilter === 'range' && (startDate || endDate)) {
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;
      }

      if (searchTerm.trim()) params.searchTerm = searchTerm.trim();
      if (selectedTour) params.tourName = selectedTour;
      if (selectedPaymentMethod) params.paymentMethod = selectedPaymentMethod;
      if (selectedSupplier) params.supplier = selectedSupplier;
      if (selectedPhotographer) params.photographer = selectedPhotographer;
      if (minAmount) params.minAmount = minAmount;
      if (maxAmount) params.maxAmount = maxAmount;

      const res = await ticketService.getAll(params);
      if (res.data?.success) {
        const groups = Array.isArray(res.data.data) ? res.data.data : [];
        setTripGroups(groups);
        setGlobalTotals(res.data.globalTotals || null);

        const newPagination = {
          page: res.data.pagination?.page || targetPage,
          totalPages: res.data.pagination?.totalPages || 1,
          totalTickets: res.data.pagination?.totalTickets || groups.reduce((acc, g) => acc + (g.tickets?.length || 0), 0)
        };
        setPagination(newPagination);
        setPage(newPagination.page);

        // Cache the successful network response for fast offline browsing
        await cacheFormData(cacheKey, {
          data: groups,
          globalTotals: res.data.globalTotals || null,
          pagination: newPagination
        });

        // Expand all trip groups by default
        const initExpanded = {};
        groups.forEach((g, idx) => {
          const key = g.trip?._id || `group_${idx}`;
          initExpanded[key] = true;
        });
        setExpandedTrips(initExpanded);
      }
    } catch (err) {
      console.warn('Error fetching tickets:', err.message);
      const cached = await getCachedFormData(cacheKey);
      if (!cached || !cached.data || cached.data.length === 0) {
        Alert.alert('تنبيه', 'تعذر الاتصال بالسيرفر ولا توجد بيانات مخزنة محلياً لهذا الفلتر.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchTickets(page);
  };

  const toggleTripExpand = (tripId) => {
    setExpandedTrips(prev => ({
      ...prev,
      [tripId]: !prev[tripId]
    }));
  };

  const applyAdvancedFilters = () => {
    setFilterModalOpen(false);
    fetchTickets(1);
  };

  const resetAllFilters = () => {
    setDateFilter('today');
    setCustomDate(new Date().toLocaleDateString('en-CA'));
    setStartDate(new Date().toLocaleDateString('en-CA'));
    setEndDate(new Date().toLocaleDateString('en-CA'));
    setSearchTerm('');
    setSelectedTour('');
    setSelectedPaymentMethod('');
    setSelectedSupplier('');
    setSelectedPhotographer('');
    setMinAmount('');
    setMaxAmount('');
    setFilterModalOpen(false);
    fetchTickets(1);
  };

  const handlePrintTicket = async (ticket) => {
    try {
      const savedId = await blePrinter.getSavedPrinterId();
      if (!savedId) {
        Alert.alert(
          '⚠️ لا توجد طابعة محفوظة',
          'يرجى فتح إعدادات الطابعة والاتصال بطابعة البلوتوث أولاً.'
        );
        return;
      }
      await blePrinter.print(ticket, savedId, 'en');
      Alert.alert('✅ تم الإرسال', 'تم إرسال التذكرة للطباعة بنجاح');
    } catch (err) {
      Alert.alert('خطأ في الطباعة', err.message || 'فشل الاتصال بالطابعة.');
    }
  };

  const openEditModal = (ticket) => {
    setEditingTicket(ticket);
    setEditClientName(ticket.clientName || ticket.customerName || ticket.client?.name || '');
    setEditPrice(ticket.price?.toString() || '0');
  };

  const handleSaveEdit = async () => {
    if (!editingTicket) return;
    setUpdating(true);
    try {
      await ticketService.update(editingTicket.id || editingTicket._id, {
        clientName: editClientName,
        customerName: editClientName,
        price: Number(editPrice)
      });
      Alert.alert('نجاح', 'تم تعديل بيانات التذكرة بنجاح');
      setEditingTicket(null);
      fetchTickets(page);
    } catch (err) {
      Alert.alert('خطأ', err.response?.data?.message || 'فشل تعديل التذكرة');
    } finally {
      setUpdating(false);
    }
  };

  const handleDeleteTicket = (id) => {
    Alert.alert('حذف التذكرة', 'هل أنت متأكد من حذف هذه التذكرة نهائياً؟', [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'حذف',
        style: 'destructive',
        onPress: async () => {
          try {
            await ticketService.delete(id);
            Alert.alert('تم الحذف', 'تم حذف التذكرة بنجاح');
            fetchTickets(page);
          } catch (err) {
            Alert.alert('خطأ', err.response?.data?.message || 'فشل حذف التذكرة');
          }
        }
      }
    ]);
  };

  // Convert metadata arrays safely to { label, value }
  const tourOptions = useMemo(() => [
    { label: 'جميع الرحلات (All Tours)', value: '' },
    ...(tours || []).map(t => ({ label: t?.name || 'رحلة', value: t?.name || '' }))
  ], [tours]);

  const paymentOptions = useMemo(() => [
    { label: 'جميع طرق الدفع (All Payments)', value: '' },
    ...(paymentMethods || []).map(p => ({ label: p?.name || 'دفع', value: p?._id || p?.id || '' }))
  ], [paymentMethods]);

  const supplierOptions = useMemo(() => [
    { label: 'جميع الموردين (All Suppliers)', value: '' },
    ...(suppliers || []).map(s => ({ label: s?.name || 'مورد', value: s?._id || s?.id || '' }))
  ], [suppliers]);

  const photographerOptions = useMemo(() => [
    { label: 'جميع المصورين (All Photographers)', value: '' },
    ...(photographers || []).map(ph => ({ label: ph?.nickName || ph?.name || 'مصور', value: ph?._id || ph?.id || '' }))
  ], [photographers]);

  // Use exact globalTotals from server, or fallback to tickets summation
  const calculatedTotals = useMemo(() => {
    if (globalTotals?.totalRevenue && Object.keys(globalTotals.totalRevenue).length > 0) {
      return {
        totalRevenue: globalTotals.totalRevenue,
        grandTotalEGP: Number(globalTotals.grandTotalEGP) || 0,
        grandNetEGP: Number(globalTotals.grandNetEGP) || 0
      };
    }

    const res = { totalRevenue: {}, grandTotalEGP: 0, grandNetEGP: 0 };
    (tripGroups || []).forEach(g => {
      (g.tickets || []).forEach(t => {
        const curr = t.currency || 'USD';
        res.totalRevenue[curr] = (res.totalRevenue[curr] || 0) + (Number(t.price) || 0);
        res.grandTotalEGP += (Number(t.priceInEGP) || 0);
      });
    });
    return res;
  }, [globalTotals, tripGroups]);

  const totalTicketsInView = useMemo(() => {
    return pagination.totalTickets || (tripGroups || []).reduce((acc, g) => acc + (g.tickets?.length || 0), 0);
  }, [pagination.totalTickets, tripGroups]);

  const isAdvancedFiltered = selectedTour || selectedPaymentMethod || selectedSupplier || selectedPhotographer || minAmount || maxAmount;

  if (!isSuperAdmin) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: THEME.background }]} edges={['top']}>
        <View style={styles.center}>
          <AlertCircle size={48} color={THEME.danger} />
          <Text style={[styles.unauthText, { color: THEME.text }]}>
            عذراً، هذه الصفحة مخصصة لمدير النظام والمحاسب فقط.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: THEME.background }} edges={['top']}>
      {/* SubHeader */}
      <SubHeader
        title="تذاكر رحلات البحر"
        subtitle="عرض ومراجعة التذاكر وتصفية الحسابات والطباعة"
        icon={FileText}
        onBack={() => router.back()}
      />

      {/* Main Controls Card */}
      <View style={[styles.controlCard, { backgroundColor: THEME.surface, borderBottomColor: THEME.border }]}>
        {/* Search Bar & Filter Toggle */}
        <View style={styles.searchRow}>
          <View style={[styles.searchInputContainer, { backgroundColor: THEME.background, borderColor: THEME.border }]}>
            <Search size={18} color={THEME.textMuted} />
            <TextInput
              style={[styles.searchInput, { color: THEME.text }]}
              placeholder="بحث برقم التذكرة، العميل، الفندق، الغرفة..."
              placeholderTextColor={THEME.textMuted}
              value={searchTerm}
              onChangeText={setSearchTerm}
              onSubmitEditing={() => fetchTickets(1)}
            />
            {searchTerm ? (
              <TouchableOpacity onPress={() => { setSearchTerm(''); fetchTickets(1); }}>
                <X size={16} color={THEME.textMuted} />
              </TouchableOpacity>
            ) : null}
          </View>

          <TouchableOpacity
            style={[
              styles.iconBtn,
              {
                backgroundColor: isAdvancedFiltered ? THEME.primary : THEME.primary + '15',
                borderColor: THEME.primary
              }
            ]}
            onPress={() => setFilterModalOpen(true)}
          >
            <Filter size={18} color={isAdvancedFiltered ? THEME.white : THEME.primary} />
          </TouchableOpacity>
        </View>

        {/* Date Filter Tabs (Today, Yesterday, Tomorrow, Custom Date, Date Range, All, Rest) */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.dateFilterRow} contentContainerStyle={{ gap: 8 }}>
          {[
            { key: 'today', label: 'تذاكر اليوم' },
            { key: 'yesterday', label: 'تذاكر الأمس' },
            { key: 'tomorrow', label: 'تذاكر الغد' },
            { key: 'custom', label: 'تاريخ مخصص 📅' },
            { key: 'range', label: 'فترة زمنية 🗓️' },
            { key: 'all', label: 'كل التذاكر' },
            { key: 'rest', label: 'المتبقي (الآجل)' },
          ].map(tab => {
            const active = dateFilter === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => { setDateFilter(tab.key); setPage(1); }}
                style={[
                  styles.dateTab,
                  {
                    backgroundColor: active ? THEME.primary : THEME.background,
                    borderColor: active ? THEME.primary : THEME.border
                  }
                ]}
              >
                <Text style={[styles.dateTabText, { color: active ? THEME.white : THEME.textMuted }]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* ── Custom Single Date Input Strip ── */}
        {dateFilter === 'custom' && (
          <View style={[styles.customDateStrip, { backgroundColor: THEME.background, borderColor: THEME.border }]}>
            <Calendar size={16} color={THEME.primary} />
            <Text style={[styles.customDateLabel, { color: THEME.textMuted }]}>التاريخ:</Text>
            <TextInput
              style={[styles.customDateInput, { color: THEME.text }]}
              value={customDate}
              onChangeText={setCustomDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={THEME.textMuted}
              keyboardType="numbers-and-punctuation"
            />
            <TouchableOpacity
              style={[styles.customDateApplyBtn, { backgroundColor: THEME.primary }]}
              onPress={() => fetchTickets(1)}
            >
              <Text style={{ color: THEME.white, fontWeight: '800', fontSize: 12 }}>عرض</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── Custom Date Range Inputs Strip ── */}
        {dateFilter === 'range' && (
          <View style={[styles.rangeDateContainer, { backgroundColor: THEME.background, borderColor: THEME.border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
              <Calendar size={14} color={THEME.primary} />
              <Text style={{ fontSize: 11, fontWeight: '800', color: THEME.primary }}>تحديد نطاق الفترة الزمنية:</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rangeInputLabel, { color: THEME.textMuted }]}>من تاريخ:</Text>
                <TextInput
                  style={[styles.rangeInputBox, { color: THEME.text, borderColor: THEME.border }]}
                  value={startDate}
                  onChangeText={setStartDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={THEME.textMuted}
                  keyboardType="numbers-and-punctuation"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rangeInputLabel, { color: THEME.textMuted }]}>إلى تاريخ:</Text>
                <TextInput
                  style={[styles.rangeInputBox, { color: THEME.text, borderColor: THEME.border }]}
                  value={endDate}
                  onChangeText={setEndDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={THEME.textMuted}
                  keyboardType="numbers-and-punctuation"
                />
              </View>
              <TouchableOpacity
                style={[styles.rangeApplyBtn, { backgroundColor: THEME.primary }]}
                onPress={() => fetchTickets(1)}
              >
                <Text style={{ color: THEME.white, fontWeight: '800', fontSize: 12 }}>تطبيق</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Global Financial Summary Chips (Exact real figures from server) */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.summaryRow} contentContainerStyle={{ gap: 8 }}>
          <View style={[styles.summaryChip, { backgroundColor: THEME.primary + '15', borderColor: THEME.primary + '30' }]}>
            <Text style={[styles.summaryLabel, { color: THEME.primary }]}>
              إجمالي التذاكر: <Text style={{ fontWeight: '900' }}>{totalTicketsInView}</Text>
            </Text>
          </View>

          {Object.entries(calculatedTotals?.totalRevenue || {}).map(([curr, sum]) => (
            <View key={curr} style={[styles.summaryChip, { backgroundColor: THEME.success + '15', borderColor: THEME.success + '30' }]}>
              <Text style={[styles.summaryValue, { color: THEME.success }]}>
                {curr}: <Text style={{ fontWeight: '900' }}>{Number(sum).toLocaleString()}</Text>
              </Text>
            </View>
          ))}

          {calculatedTotals?.grandTotalEGP > 0 && (
            <View style={[styles.summaryChip, { backgroundColor: THEME.accent + '15', borderColor: THEME.accent + '30' }]}>
              <Text style={[styles.summaryValue, { color: THEME.accent }]}>
                الإجمالي (EGP): <Text style={{ fontWeight: '900' }}>{Number(calculatedTotals.grandTotalEGP).toLocaleString()}</Text>
              </Text>
            </View>
          )}
        </ScrollView>
      </View>

      {/* Trip Grouped Tickets List (Photographer TripGroup Style) */}
      {loading && !refreshing && tripGroups.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={THEME.primary} />
          <Text style={{ marginTop: 8, color: THEME.textMuted }}>جاري تحميل التذاكر والمجموعات...</Text>
        </View>
      ) : (
        <FlatList
          data={tripGroups}
          keyExtractor={(group, idx) => group.trip?._id || `grp_${idx}`}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[THEME.primary]} />}
          contentContainerStyle={{ padding: spacing.md, paddingBottom: 40 }}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ship size={48} color={THEME.textMuted} style={{ marginBottom: 12, opacity: 0.5 }} />
              <Text style={{ color: THEME.text, fontWeight: '700', fontSize: typography.base, marginBottom: 4 }}>
                لا توجد تذاكر مسجلة
              </Text>
              <Text style={{ color: THEME.textMuted, fontSize: typography.sm, textAlign: 'center' }}>
                لم يتم العثور على أي تذاكر مطابقة للفلاتر وتاريخ العرض المختار.
              </Text>
            </View>
          }
          ListFooterComponent={
            pagination.totalPages > 1 ? (
              <View style={styles.paginationBar}>
                <TouchableOpacity
                  style={[styles.pageBtn, { opacity: page <= 1 ? 0.3 : 1 }]}
                  onPress={() => fetchTickets(page - 1)}
                  disabled={page <= 1}
                >
                  <Text style={[styles.pageBtnText, { color: THEME.primary }]}>← السابق</Text>
                </TouchableOpacity>

                <View style={[styles.pageInfo, { backgroundColor: THEME.primary + '15' }]}>
                  <Text style={[styles.pageInfoText, { color: THEME.primary }]}>
                    صفحة {page} من {pagination.totalPages}
                  </Text>
                  <Text style={[styles.pageTotalText, { color: THEME.textMuted }]}>
                    ({pagination.totalTickets} تذكرة)
                  </Text>
                </View>

                <TouchableOpacity
                  style={[styles.pageBtn, { opacity: page >= pagination.totalPages ? 0.3 : 1 }]}
                  onPress={() => fetchTickets(page + 1)}
                  disabled={page >= pagination.totalPages}
                >
                  <Text style={[styles.pageBtnText, { color: THEME.primary }]}>التالي →</Text>
                </TouchableOpacity>
              </View>
            ) : null
          }
          renderItem={({ item: group, index }) => {
            const trip = group.trip || {};
            const tripId = trip._id || `group_${index}`;
            const tickets = group.tickets || [];
            const isExpanded = expandedTrips[tripId] !== false;

            const boatName =
              (trip.boatId?.name && trip.submarineId?.name)
                ? `${trip.boatId.name} & ${trip.submarineId.name}`
                : trip.boatId?.name || trip.submarineId?.name || trip.speedId?.name || trip.supplierId?.name || trip.boatName || 'رحلة بحرية';

            const tripDateStr = trip.tripDate ? new Date(trip.tripDate).toLocaleDateString('ar-EG', { weekday: 'short', day: 'numeric', month: 'numeric' }) : '';
            const totalInEGP = tickets.reduce((s, t) => s + (t.priceInEGP || 0), 0);

            return (
              <View style={[styles.photographerGroupContainer, { borderColor: THEME.border }]}>
                {/* Trip Header — Anchor & Primary Bar */}
                <TouchableOpacity
                  style={[styles.photographerGroupHeader, { backgroundColor: THEME.primary }]}
                  onPress={() => toggleTripExpand(tripId)}
                  activeOpacity={0.85}
                >
                  <View style={styles.headerLeft}>
                    <View style={styles.tripNameRow}>
                      <Anchor color="#fff" size={16} strokeWidth={2.5} />
                      <Text style={styles.tripName} numberOfLines={1}>{boatName}</Text>
                    </View>
                    {tripDateStr ? (
                      <View style={styles.tripDateRow}>
                        <Calendar color="rgba(255,255,255,0.8)" size={12} strokeWidth={2.5} />
                        <Text style={styles.tripDate}>{tripDateStr}</Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.headerRight}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.ticketCount}>{tickets.length} تذكرة</Text>
                        {totalInEGP > 0 && (
                          <Text style={styles.totalHeaderAmount}>EGP {totalInEGP.toLocaleString()}</Text>
                        )}
                      </View>
                      {isExpanded ? (
                        <ChevronUp color="#fff" size={20} strokeWidth={2.5} />
                      ) : (
                        <ChevronDown color="#fff" size={20} strokeWidth={2.5} />
                      )}
                    </View>
                  </View>
                </TouchableOpacity>

                {/* Expanded Tickets List */}
                {isExpanded && (
                  <View style={{ backgroundColor: THEME.surface }}>
                    {tickets.length === 0 ? (
                      <View style={{ padding: spacing.xl, alignItems: 'center' }}>
                        <Text style={{ color: THEME.textMuted, fontSize: typography.sm }}>لا توجد تذاكر لهذه الرحلة</Text>
                      </View>
                    ) : (
                      tickets.map((ticket, tIdx) => {
                        const serial = ticket.serialNumber || ticket.ticketNumber || ticket._id?.substring(0, 8) || '---';
                        const client = ticket.clientName || ticket.customerName || ticket.client?.name || 'Guest';
                        const hotel = ticket.hotel?.name || ticket.hotel || '';
                        const room = ticket.roomNumber ? `#${ticket.roomNumber}` : '';
                        const price = ticket.price || 0;
                        const paid = ticket.paid || 0;
                        const rest = ticket.rest !== undefined ? ticket.rest : Math.max(0, price - paid);
                        const curr = ticket.currency || 'USD';

                        return (
                          <View
                            key={ticket._id || ticket.id || tIdx}
                            style={[
                              styles.ticketItem,
                              {
                                borderBottomColor: THEME.border,
                                backgroundColor: THEME.surface
                              }
                            ]}
                          >
                            <View style={styles.ticketBody}>
                              <View style={styles.ticketLeft}>
                                <Text style={[styles.serialText, { color: THEME.primary }]}>{serial}</Text>
                                <Text style={[styles.clientText, { color: THEME.text }]}>{client}</Text>

                                {hotel ? (
                                  <View style={styles.detailRow}>
                                    <Building2 color={THEME.textMuted} size={13} />
                                    <Text style={[styles.detailText, { color: THEME.textMuted }]}>{hotel} {room}</Text>
                                  </View>
                                ) : null}

                                {ticket.deliveryTime ? (
                                  <View style={styles.detailRow}>
                                    <Clock color={THEME.textMuted} size={13} />
                                    <Text style={[styles.detailText, { color: THEME.textMuted }]}>{ticket.deliveryTime}</Text>
                                  </View>
                                ) : null}

                                {ticket.deliveryLocation ? (
                                  <View style={styles.detailRow}>
                                    <MapPin color={THEME.textMuted} size={13} />
                                    <Text style={[styles.detailText, { color: THEME.textMuted }]}>{ticket.deliveryLocation}</Text>
                                  </View>
                                ) : null}
                              </View>

                              <View style={styles.ticketRight}>
                                <Text style={[styles.priceText, { color: THEME.text }]}>{curr} {price.toLocaleString()}</Text>
                                {ticket.priceInEGP > 0 && (
                                  <Text style={[styles.egpText, { color: THEME.textMuted }]}>EGP {Number(ticket.priceInEGP).toLocaleString()}</Text>
                                )}
                                {rest > 0 ? (
                                  <Text style={[styles.restText, { color: THEME.danger }]}>متبقي: {rest} {curr}</Text>
                                ) : (
                                  <Text style={[styles.paidText, { color: THEME.success }]}>مدفوع: {paid || price}</Text>
                                )}
                              </View>
                            </View>

                            {/* Actions Toolbar */}
                            <View style={[styles.actionsToolbar, { borderTopColor: THEME.border, backgroundColor: THEME.background }]}>
                              <TouchableOpacity style={styles.actionBtn} onPress={() => handlePrintTicket(ticket)}>
                                <Printer color={THEME.textMuted} size={16} />
                                <Text style={[styles.actionBtnText, { color: THEME.textMuted }]}>طباعة</Text>
                              </TouchableOpacity>

                              <TouchableOpacity style={[styles.actionBtn, { borderLeftWidth: 1, borderLeftColor: THEME.border }]} onPress={() => setViewTicket(ticket)}>
                                <Eye color={THEME.primary} size={16} />
                                <Text style={[styles.actionBtnText, { color: THEME.primary }]}>التفاصيل</Text>
                              </TouchableOpacity>

                              <TouchableOpacity style={[styles.actionBtn, { borderLeftWidth: 1, borderLeftColor: THEME.border }]} onPress={() => openEditModal(ticket)}>
                                <Edit3 color={THEME.primary} size={16} />
                                <Text style={[styles.actionBtnText, { color: THEME.primary }]}>تعديل</Text>
                              </TouchableOpacity>

                              <TouchableOpacity style={[styles.actionBtn, { borderLeftWidth: 1, borderLeftColor: THEME.border }]} onPress={() => handleDeleteTicket(ticket._id || ticket.id)}>
                                <Trash2 color={THEME.danger} size={16} />
                              </TouchableOpacity>
                            </View>
                          </View>
                        );
                      })
                    )}
                  </View>
                )}
              </View>
            );
          }}
        />
      )}

      {/* ── Advanced Search & Filter Modal (Safe, No Nested Modals) ── */}
      <Modal visible={filterModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: THEME.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: THEME.text }]}>تصفية وفلترة التذاكر المتقدمة</Text>
              <TouchableOpacity onPress={() => setFilterModalOpen(false)}>
                <X size={22} color={THEME.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 440 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {/* Date Range in Modal */}
              <View style={{ marginBottom: 12 }}>
                <Text style={[styles.selectLabel, { color: THEME.text }]}>تاريخ أو فترة التذاكر</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <TextInput
                      style={[styles.modalInput, { backgroundColor: THEME.background, color: THEME.text, borderColor: THEME.border }]}
                      value={startDate}
                      onChangeText={setStartDate}
                      placeholder="من (YYYY-MM-DD)"
                      placeholderTextColor={THEME.textMuted}
                      keyboardType="numbers-and-punctuation"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <TextInput
                      style={[styles.modalInput, { backgroundColor: THEME.background, color: THEME.text, borderColor: THEME.border }]}
                      value={endDate}
                      onChangeText={setEndDate}
                      placeholder="إلى (YYYY-MM-DD)"
                      placeholderTextColor={THEME.textMuted}
                      keyboardType="numbers-and-punctuation"
                    />
                  </View>
                </View>
              </View>

              {/* Tour Dropdown */}
              <InlineSearchSelect
                label="نوع الرحلة / Tour"
                placeholder="جميع الرحلات..."
                value={selectedTour}
                options={tourOptions}
                onSelect={(val) => setSelectedTour(val)}
                THEME={THEME}
              />

              {/* Payment Method Dropdown */}
              <InlineSearchSelect
                label="طريقة الدفع / Payment Method"
                placeholder="جميع طرق الدفع..."
                value={selectedPaymentMethod}
                options={paymentOptions}
                onSelect={(val) => setSelectedPaymentMethod(val)}
                THEME={THEME}
              />

              {/* Supplier Dropdown */}
              <InlineSearchSelect
                label="المورد / Supplier"
                placeholder="جميع الموردين..."
                value={selectedSupplier}
                options={supplierOptions}
                onSelect={(val) => setSelectedSupplier(val)}
                THEME={THEME}
              />

              {/* Photographer Dropdown */}
              <InlineSearchSelect
                label="المصور / Photographer"
                placeholder="جميع المصورين..."
                value={selectedPhotographer}
                options={photographerOptions}
                onSelect={(val) => setSelectedPhotographer(val)}
                THEME={THEME}
              />

              {/* Price Range */}
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.selectLabel, { color: THEME.text }]}>الحد الأدنى للسعر</Text>
                  <TextInput
                    style={[styles.modalInput, { backgroundColor: THEME.background, color: THEME.text, borderColor: THEME.border }]}
                    value={minAmount}
                    onChangeText={setMinAmount}
                    placeholder="0"
                    placeholderTextColor={THEME.textMuted}
                    keyboardType="numeric"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.selectLabel, { color: THEME.text }]}>الحد الأقصى للسعر</Text>
                  <TextInput
                    style={[styles.modalInput, { backgroundColor: THEME.background, color: THEME.text, borderColor: THEME.border }]}
                    value={maxAmount}
                    onChangeText={setMaxAmount}
                    placeholder="10000"
                    placeholderTextColor={THEME.textMuted}
                    keyboardType="numeric"
                  />
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity style={[styles.btnSecondary, { borderColor: THEME.border }]} onPress={resetAllFilters}>
                <RotateCcw size={16} color={THEME.textMuted} style={{ marginRight: 4 }} />
                <Text style={{ color: THEME.textMuted, fontWeight: '700' }}>إعادة ضبط</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btnPrimary, { backgroundColor: THEME.primary }]} onPress={applyAdvancedFilters}>
                <Check size={16} color={THEME.white} style={{ marginRight: 4 }} />
                <Text style={{ color: THEME.white, fontWeight: '800' }}>تطبيق الفلاتر</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── View Ticket Details Modal ── */}
      <Modal visible={!!viewTicket} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: THEME.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: THEME.text }]}>تفاصيل التذكرة #{viewTicket?.serialNumber || '---'}</Text>
              <TouchableOpacity onPress={() => setViewTicket(null)}>
                <X size={22} color={THEME.textMuted} />
              </TouchableOpacity>
            </View>

            {viewTicket && (
              <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
                <View style={styles.detailCardRow}>
                  <Text style={[styles.detailCardLabel, { color: THEME.textMuted }]}>العميل:</Text>
                  <Text style={[styles.detailCardValue, { color: THEME.text }]}>{viewTicket.clientName || 'بدون اسم'}</Text>
                </View>
                <View style={styles.detailCardRow}>
                  <Text style={[styles.detailCardLabel, { color: THEME.textMuted }]}>الفندق والغرفة:</Text>
                  <Text style={[styles.detailCardValue, { color: THEME.text }]}>
                    {viewTicket.hotel?.name || viewTicket.hotel || '---'} {viewTicket.roomNumber ? `(غرفة ${viewTicket.roomNumber})` : ''}
                  </Text>
                </View>
                <View style={styles.detailCardRow}>
                  <Text style={[styles.detailCardLabel, { color: THEME.textMuted }]}>السعر الإجمالي:</Text>
                  <Text style={[styles.detailCardValue, { color: THEME.success, fontWeight: '900' }]}>
                    {viewTicket.price || 0} {viewTicket.currency || 'USD'}
                  </Text>
                </View>
                <View style={styles.detailCardRow}>
                  <Text style={[styles.detailCardLabel, { color: THEME.textMuted }]}>المدفوع:</Text>
                  <Text style={[styles.detailCardValue, { color: THEME.text }]}>
                    {viewTicket.paid || 0} {viewTicket.currency || 'USD'}
                  </Text>
                </View>
                <View style={styles.detailCardRow}>
                  <Text style={[styles.detailCardLabel, { color: THEME.textMuted }]}>المتبقي:</Text>
                  <Text style={[styles.detailCardValue, { color: viewTicket.rest > 0 ? THEME.danger : THEME.success, fontWeight: '900' }]}>
                    {viewTicket.rest || 0} {viewTicket.currency || 'USD'}
                  </Text>
                </View>
                <View style={styles.detailCardRow}>
                  <Text style={[styles.detailCardLabel, { color: THEME.textMuted }]}>طريقة الدفع:</Text>
                  <Text style={[styles.detailCardValue, { color: THEME.text }]}>
                    {viewTicket.paymentMethod?.name || viewTicket.paymentMethod || 'نقدي'}
                  </Text>
                </View>
                <View style={styles.detailCardRow}>
                  <Text style={[styles.detailCardLabel, { color: THEME.primary }]}>الرحلة:</Text>
                  <Text style={[styles.detailCardValue, { color: THEME.primary }]}>
                    {viewTicket.tour?.name || viewTicket.tourName || 'عام'}
                  </Text>
                </View>
                <View style={styles.detailCardRow}>
                  <Text style={[styles.detailCardLabel, { color: THEME.textMuted }]}>وقت ومكان التسليم:</Text>
                  <Text style={[styles.detailCardValue, { color: THEME.text }]}>
                    {viewTicket.deliveryTime || '--:--'} | {viewTicket.deliveryLocation || 'الاستقبال'}
                  </Text>
                </View>
              </ScrollView>
            )}

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.btnPrimary, { backgroundColor: THEME.primary, width: '100%' }]}
                onPress={() => setViewTicket(null)}
              >
                <Text style={{ color: THEME.white, fontWeight: '800' }}>إغلاق</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Edit Ticket Modal ── */}
      <Modal visible={!!editingTicket} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: THEME.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: THEME.text }]}>تعديل التذكرة #{editingTicket?.serialNumber}</Text>
              <TouchableOpacity onPress={() => setEditingTicket(null)}>
                <X size={22} color={THEME.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={{ gap: 14, marginVertical: 10 }}>
              <View>
                <Text style={[styles.selectLabel, { color: THEME.text }]}>اسم العميل</Text>
                <TextInput
                  style={[styles.modalInput, { backgroundColor: THEME.background, color: THEME.text, borderColor: THEME.border }]}
                  value={editClientName}
                  onChangeText={setEditClientName}
                  placeholder="اسم العميل"
                  placeholderTextColor={THEME.textMuted}
                />
              </View>

              <View>
                <Text style={[styles.selectLabel, { color: THEME.text }]}>السعر الإجمالي</Text>
                <TextInput
                  style={[styles.modalInput, { backgroundColor: THEME.background, color: THEME.text, borderColor: THEME.border }]}
                  value={editPrice}
                  onChangeText={setEditPrice}
                  keyboardType="numeric"
                  placeholder="السعر"
                  placeholderTextColor={THEME.textMuted}
                />
              </View>
            </View>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.btnSecondary, { borderColor: THEME.border }]}
                onPress={() => setEditingTicket(null)}
                disabled={updating}
              >
                <Text style={{ color: THEME.textMuted, fontWeight: '700' }}>إلغاء</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btnPrimary, { backgroundColor: THEME.primary }]}
                onPress={handleSaveEdit}
                disabled={updating}
              >
                {updating ? (
                  <ActivityIndicator size="small" color={THEME.white} />
                ) : (
                  <Text style={{ color: THEME.white, fontWeight: '800' }}>حفظ التعديلات</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
      <UniversalBottomNav />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl },
  unauthText: { marginTop: 12, fontSize: typography.base, textAlign: 'center', fontWeight: '700' },

  controlCard: {
    padding: spacing.md,
    borderBottomWidth: 1,
    gap: 10,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 42,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: typography.sm,
    textAlign: 'right',
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dateFilterRow: {
    flexDirection: 'row',
    marginTop: 2,
  },
  dateTab: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  dateTabText: {
    fontSize: typography.xs,
    fontWeight: '800',
  },

  // Custom date single strip
  customDateStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 8,
  },
  customDateLabel: {
    fontSize: typography.xs,
    fontWeight: '700',
  },
  customDateInput: {
    flex: 1,
    fontSize: typography.sm,
    fontWeight: '800',
    paddingVertical: 2,
    textAlign: 'right',
  },
  customDateApplyBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.sm,
  },

  // Date Range container
  rangeDateContainer: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 10,
  },
  rangeInputLabel: {
    fontSize: 10,
    fontWeight: '700',
    marginBottom: 2,
    textAlign: 'right',
  },
  rangeInputBox: {
    height: 36,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: 8,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'right',
  },
  rangeApplyBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 14,
  },

  summaryRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  summaryChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  summaryValue: {
    fontSize: 11,
    fontWeight: '700',
  },

  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl * 2,
  },

  // Photographer TripGroup style
  photographerGroupContainer: {
    borderRadius: radius.lg,
    marginBottom: spacing.lg,
    overflow: 'hidden',
    ...shadows.md,
    borderWidth: 1,
  },
  photographerGroupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.lg,
  },
  headerLeft: { flex: 1, gap: 4 },
  headerRight: { justifyContent: 'center' },
  tripNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tripName: { fontSize: typography.lg, fontWeight: '700', color: '#fff' },
  tripDateRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tripDate: { fontSize: typography.xs, color: 'rgba(255,255,255,0.8)', fontWeight: '500' },
  ticketCount: { fontSize: typography.sm, color: 'rgba(255,255,255,0.9)', fontWeight: '600' },
  totalHeaderAmount: { fontSize: typography.base, color: '#fff', fontWeight: '700', marginTop: 2 },

  ticketItem: {
    borderBottomWidth: 1,
  },
  ticketBody: {
    flexDirection: 'row',
    padding: spacing.md,
    justifyContent: 'space-between',
  },
  ticketLeft: { flex: 1, gap: 4 },
  ticketRight: { alignItems: 'flex-end', gap: 2, paddingTop: spacing.xs },

  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  detailText: { fontSize: typography.sm },

  serialText: { fontSize: typography.sm, fontWeight: '800', letterSpacing: 0.8 },
  clientText: { fontSize: typography.lg, fontWeight: '700', textAlign: 'left', marginBottom: 2 },

  priceText: { fontSize: typography.lg, fontWeight: '800' },
  egpText: { fontSize: typography.sm, fontWeight: '600' },
  paidText: { fontSize: typography.xs, fontWeight: '700', marginTop: 4 },
  restText: { fontSize: typography.xs, fontWeight: '800', marginTop: 4 },

  actionsToolbar: {
    flexDirection: 'row',
    borderTopWidth: 1,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.md,
  },
  actionBtnText: {
    fontSize: typography.sm,
    fontWeight: '700',
  },

  paginationBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
    paddingVertical: spacing.sm,
  },
  pageBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  pageBtnText: {
    fontSize: typography.sm,
    fontWeight: '800',
  },
  pageInfo: {
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: radius.md,
  },
  pageInfoText: {
    fontSize: 12,
    fontWeight: '800',
  },
  pageTotalText: {
    fontSize: 10,
    fontWeight: '600',
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.md,
  },
  modalCard: {
    width: '100%',
    maxWidth: 480,
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: 12,
    ...shadows.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: typography.base,
    fontWeight: '900',
  },
  selectLabel: {
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 4,
    textAlign: 'right',
  },
  modalInput: {
    height: 42,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: typography.sm,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  btnPrimary: {
    flex: 1,
    height: 42,
    borderRadius: radius.md,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnSecondary: {
    flex: 1,
    height: 42,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Non-nested Dropdown styles
  dropdownContainer: {
    borderWidth: 1.5,
    borderRadius: radius.md,
    marginTop: 4,
    overflow: 'hidden',
    ...shadows.md,
  },
  dropdownSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderBottomWidth: 1,
    gap: 6,
  },
  dropdownSearchInput: {
    flex: 1,
    fontSize: 12,
    paddingVertical: 2,
    textAlign: 'right',
  },
  dropdownOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  dropdownOptionText: {
    fontSize: 13,
  },
  noResultText: {
    padding: 12,
    textAlign: 'center',
    fontSize: 12,
  },

  detailCardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  detailCardLabel: {
    fontSize: typography.xs,
    fontWeight: '700',
  },
  detailCardValue: {
    fontSize: typography.xs,
    fontWeight: '700',
  },
});
