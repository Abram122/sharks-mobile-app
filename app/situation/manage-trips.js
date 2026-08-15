import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  TextInput, Modal, ActivityIndicator, RefreshControl, Alert, Share, ScrollView
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import { tripService } from '../../src/services/services';
import {
  Ship, Trash2, Edit3, Search, X, AlertCircle,
  Copy, Image as ImageIcon, FileSpreadsheet, Anchor, Gauge, ChevronLeft, Calendar, Camera, Briefcase, MapPin, Crown, Check
} from 'lucide-react-native';
import { radius, typography, spacing, shadows } from '../../src/theme/tokens';
import { boatService, submarineService, speedService, marinaService, supplierService, photographerService } from '../../src/services/services';

import ViewShot from 'react-native-view-shot';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import AppHeader from '../../src/components/AppHeader';

export default function ManageTripsScreen() {
  const { user } = useAuth();
  const { THEME } = useTheme();
  const router = useRouter();

  const isSuperAdmin = (user?.role || user?.admin?.role) === 'super-admin' || (user?.role || user?.admin?.role) === 'superadmin';

  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchDate, setSearchDate] = useState('');
  const [filterType, setFilterType] = useState('all');

  // Ref for screenshot export
  const exportTableRef = useRef(null);

  // Metadata for Full Editing
  const [boats, setBoats] = useState([]);
  const [submarines, setSubmarines] = useState([]);
  const [speeds, setSpeeds] = useState([]);
  const [marinas, setMarinas] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [photographers, setPhotographers] = useState([]);

  // Edit Modal State
  const [editingTrip, setEditingTrip] = useState(null);
  const [editSupplierId, setEditSupplierId] = useState('');
  const [editBoatId, setEditBoatId] = useState('');
  const [editSubmarineId, setEditSubmarineId] = useState('');
  const [editSpeedId, setEditSpeedId] = useState('');
  const [editMarinaId, setEditMarinaId] = useState('');
  const [editPhotographers, setEditPhotographers] = useState([]);
  const [editLeaderId, setEditLeaderId] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [updating, setUpdating] = useState(false);


  // Pagination
  const PAGE_SIZE = 20;
  const [page, setPage] = useState(1);

  // Date picker modal
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const now = new Date();
  const [pickerYear, setPickerYear] = useState(now.getFullYear());
  const [pickerMonth, setPickerMonth] = useState(now.getMonth() + 1); // 1-12
  const [pickerDay, setPickerDay] = useState(now.getDate());

  const applyDatePicker = () => {
    const y = String(pickerYear);
    const m = String(pickerMonth).padStart(2, '0');
    const d = String(pickerDay).padStart(2, '0');
    setSearchDate(`${y}-${m}-${d}`);
    setPage(1);
    setDatePickerOpen(false);
  };

  const YEARS = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i);
  const MONTHS = [
    { v: 1, l: 'يناير' }, { v: 2, l: 'فبراير' }, { v: 3, l: 'مارس' },
    { v: 4, l: 'أبريل' }, { v: 5, l: 'مايو' }, { v: 6, l: 'يونيو' },
    { v: 7, l: 'يوليو' }, { v: 8, l: 'أغسطس' }, { v: 9, l: 'سبتمبر' },
    { v: 10, l: 'أكتوبر' }, { v: 11, l: 'نوفمبر' }, { v: 12, l: 'ديسمبر' },
  ];
  const daysInMonth = new Date(pickerYear, pickerMonth, 0).getDate();
  const DAYS = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  useEffect(() => {
    fetchTrips();
  }, []);

  const fetchTrips = async () => {
    setLoading(true);
    try {
      const [resTrips, b, s, spd, m, sp, ph] = await Promise.all([
        tripService.getAll(),
        boatService.getAll().catch(() => ({ data: [] })),
        submarineService.getAll().catch(() => ({ data: [] })),
        speedService.getAll().catch(() => ({ data: [] })),
        marinaService.getAll().catch(() => ({ data: [] })),
        supplierService.getAll().catch(() => ({ data: [] })),
        photographerService.getAll().catch(() => ({ data: [] }))
      ]);

      const getArr = (r) => (Array.isArray(r.data) ? r.data : r.data?.data || []);
      const list = Array.isArray(resTrips.data) ? resTrips.data : resTrips.data?.data || [];
      setTrips(list);
      setBoats(getArr(b));
      setSubmarines(getArr(s));
      setSpeeds(getArr(spd));
      setMarinas(getArr(m));
      setSuppliers(getArr(sp).filter((x) => x.status === 'active' || !x.status));
      setPhotographers(getArr(ph).filter((x) => !x.partiallyRemoved && x.status === 'Active'));
    } catch (err) {
      Alert.alert('خطأ', err.response?.data?.message || 'فشل في تحميل قائمة الرحلات والتجهيزات');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchTrips();
  };

  const handleDeleteTrip = (id) => {
    Alert.alert('حذف الرحلة', 'هل أنت متأكد من حذف هذه الرحلة؟', [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'حذف',
        style: 'destructive',
        onPress: async () => {
          try {
            await tripService.delete(id);
            Alert.alert('تم الحذف', 'تم حذف الرحلة بنجاح');
            fetchTrips();
          } catch (err) {
            Alert.alert('خطأ', err.response?.data?.message || 'فشل حذف الرحلة');
          }
        }
      }
    ]);
  };

  const openEditModal = (trip) => {
    setEditingTrip(trip);
    setEditSupplierId(trip.supplierId?._id || trip.supplierId || '');
    setEditBoatId(trip.boatId?._id || trip.boatId || '');
    setEditSubmarineId(trip.submarineId?._id || trip.submarineId || '');
    setEditSpeedId(trip.speedId?._id || trip.speedId || '');
    setEditMarinaId(trip.marinaId?._id || trip.marinaId || '');
    setEditPhotographers(trip.photographers?.map(p => p._id || p.id || p) || []);
    setEditLeaderId(trip.leaderId?._id || trip.leaderId || '');

    if (trip.tripDate) {
      const parts = trip.tripDate.split('T');
      setEditDate(parts[0] || '');
      setEditTime(parts[1] ? parts[1].substring(0, 5) : '');
    } else {
      setEditDate('');
      setEditTime('');
    }
  };

  const handleSaveEdit = async () => {
    if (!editingTrip) return;
    setUpdating(true);
    try {
      let finalDateTime = null;
      if (editDate && editTime) {
        finalDateTime = `${editDate}T${editTime}`;
      } else if (editDate) {
        finalDateTime = `${editDate}T00:00`;
      }

      await tripService.update(editingTrip.id || editingTrip._id, {
        supplierId: editSupplierId || null,
        boatId: editBoatId || null,
        submarineId: editSubmarineId || null,
        speedId: editSpeedId || null,
        marinaId: editMarinaId || null,
        photographers: editPhotographers,
        leaderId: editLeaderId || null,
        tripDate: finalDateTime
      });
      Alert.alert('نجاح', 'تم تعديل جميع تفاصيل الرحلة بنجاح');
      setEditingTrip(null);
      fetchTrips();
    } catch (err) {
      Alert.alert('خطأ', err.response?.data?.message || 'فشل تعديل الرحلة');
    } finally {
      setUpdating(false);
    }
  };

  // Helper to format ISO date nicely into human readable Arabic time
  const formatTripDateTime = (rawDate) => {
    if (!rawDate) return 'غ/م';
    try {
      const d = new Date(rawDate);
      if (isNaN(d.getTime())) return rawDate;
      const datePart = d.toLocaleDateString('en-GB'); // DD/MM/YYYY
      const timePart = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
      return `${datePart} (${timePart})`;
    } catch {
      return rawDate;
    }
  };

  // Filter logic
  const filteredTrips = trips.filter((t) => {
    let matchesSearch = true;
    let matchesDate = true;
    let matchesType = true;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const boatName = (t.boatId?.name || t.boat?.name || '').toLowerCase();
      const subName = (t.submarineId?.name || t.submarine?.name || '').toLowerCase();
      const speedName = (t.speedId?.name || t.speed?.name || '').toLowerCase();
      const supplierName = (t.supplierId?.name || t.supplier?.name || '').toLowerCase();
      const marinaName = (t.marinaId?.name || t.marina?.name || '').toLowerCase();
      matchesSearch = boatName.includes(q) || subName.includes(q) || speedName.includes(q) || supplierName.includes(q) || marinaName.includes(q);
    }

    if (searchDate.trim()) {
      matchesDate = t.tripDate && t.tripDate.startsWith(searchDate.trim());
    }

    if (filterType === 'boats') {
      matchesType = !!(t.boatId || t.boat);
    } else if (filterType === 'submarines') {
      matchesType = !!(t.submarineId || t.submarine);
    } else if (filterType === 'speeds') {
      matchesType = !!(t.speedId || t.speed);
    }

    return matchesSearch && matchesDate && matchesType;
  });

  // 1. Export / Copy as Text (without photographers or leader)
  const exportAsText = async () => {
    if (!filteredTrips.length) {
      Alert.alert('تنبيه', 'لا توجد رحلات للتصدير');
      return;
    }

    let text = `🚢 جدول عمل الرحلات البحرية\n`;
    if (searchDate) text += `التاريخ: ${searchDate}\n`;
    text += `═══════════════════════════════\n\n`;

    filteredTrips.forEach((trip, idx) => {
      const boatName = trip.boatId?.name || trip.boat?.name || '-';
      const subName = trip.submarineId?.name || trip.submarine?.name || '-';
      const speedName = trip.speedId?.name || trip.speed?.name || '-';
      const marinaName = trip.marinaId?.name || trip.marina?.name || '-';
      const photoList = trip.photographers?.length 
        ? trip.photographers.map(p => p.nickName || p.name || p.fullName).join(', ')
        : '-';
      const time = formatTripDateTime(trip.tripDate);

      text += `${idx + 1}. اسم المركب: ${boatName}\n`;
      text += `   الغواصة: ${subName}\n`;
      text += `   Speed: ${speedName}\n`;
      text += `   المرسى: ${marinaName}\n`;
      text += `   المصورين: ${photoList}\n`;
      text += `   الميعاد: ${time}\n`;
      text += `-----------------------------------\n`;
    });

    try {
      await Share.share({
        message: text,
        title: 'جدول الرحلات'
      });
    } catch (err) {
      Alert.alert('خطأ', 'فشل مشاركة النص');
    }
  };

  // 2. Export as Image (Renders full portal-style table with ALL filteredTrips)
  const exportAsImage = async () => {
    if (!exportTableRef.current) return;
    if (!filteredTrips.length) {
      Alert.alert('تنبيه', 'لا توجد بيانات للتصدير');
      return;
    }
    try {
      const uri = await exportTableRef.current.capture();
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri);
      } else {
        Alert.alert('تم التقاط الصورة', `تم حفظ الصورة في: ${uri}`);
      }
    } catch (err) {
      Alert.alert('خطأ', 'فشل تصدير صورة الجدول');
    }
  };

  // 3. Export to Excel / CSV
  const exportToExcel = async () => {
    if (!filteredTrips.length) {
      Alert.alert('تنبيه', 'لا توجد بيانات للتصدير');
      return;
    }

    try {
      let csvContent = `\uFEFFاسم المركب / الخدمة,المورد,المرسى,المصورين,الميعاد\n`;
      filteredTrips.forEach((t) => {
        const vessel = `"${(t.boatId?.name || t.boat?.name || t.submarineId?.name || t.submarine?.name || t.speedId?.name || t.speed?.name || '-').replace(/"/g, '""')}"`;
        const supplier = `"${(t.supplierId?.name || t.supplier?.name || '-').replace(/"/g, '""')}"`;
        const marina = `"${(t.marinaId?.name || t.marina?.name || '-').replace(/"/g, '""')}"`;
        const photoList = `"${(t.photographers?.length ? t.photographers.map(p => p.nickName || p.name || p.fullName).join(', ') : '-').replace(/"/g, '""')}"`;
        const time = `"${formatTripDateTime(t.tripDate).replace(/"/g, '""')}"`;

        csvContent += `${vessel},${supplier},${marina},${photoList},${time}\n`;
      });

      const fileUri = `${FileSystem.documentDirectory}Trips_Export_${Date.now()}.csv`;
      await FileSystem.writeAsStringAsync(fileUri, csvContent, { encoding: FileSystem.EncodingType.UTF8 });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/csv',
          dialogTitle: 'تصدير ملف الرحلات (Excel / CSV)',
          UTI: 'public.comma-separated-values-text'
        });
      } else {
        Alert.alert('تم الحفظ', `تم إنشاء الملف بنجاح في: ${fileUri}`);
      }
    } catch (err) {
      Alert.alert('خطأ', 'فشل تصدير ملف Excel');
    }
  };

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
      {/* UNIFIED SYSTEM APP HEADER */}
      <AppHeader title="إدارة الرحلات البحرية" subtitle="جدول عمل رحلات البحر والتصدير بالنص والإكسيل والصورة" />

      {/* Control Card: Search, Category Tabs, Export Toolbar */}
      <View style={[styles.controlCard, { backgroundColor: THEME.surface, borderBottomColor: THEME.border }]}>
        <View style={styles.searchRow}>
          <View style={[styles.searchInputContainer, { backgroundColor: THEME.background, borderColor: THEME.border }]}>
            <Search size={18} color={THEME.textMuted} />
            <TextInput
              style={[styles.searchInput, { color: THEME.text }]}
              placeholder="بحث بالمركب، المورد، أو المرسى..."
              placeholderTextColor={THEME.textMuted}
              value={searchQuery}
              onChangeText={(v) => { setSearchQuery(v); setPage(1); }}
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => { setSearchQuery(''); setPage(1); }}>
                <X size={16} color={THEME.textMuted} />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {/* Date Picker Button Row */}
        <View style={[styles.searchRow, { marginTop: 8 }]}>
          <TouchableOpacity
            style={[styles.dateBtnTrigger, {
              backgroundColor: searchDate ? THEME.primary + '12' : THEME.background,
              borderColor: searchDate ? THEME.primary : THEME.border,
            }]}
            onPress={() => setDatePickerOpen(true)}
          >
            <Calendar size={18} color={searchDate ? THEME.primary : THEME.textMuted} />
            <Text style={[styles.dateBtnText, { color: searchDate ? THEME.primary : THEME.textMuted }]}>
              {searchDate || 'اختر تاريخاً للفلترة...'}
            </Text>
            {searchDate ? (
              <TouchableOpacity onPress={(e) => { e.stopPropagation?.(); setSearchDate(''); setPage(1); }}>
                <X size={16} color={THEME.primary} />
              </TouchableOpacity>
            ) : null}
          </TouchableOpacity>
        </View>

        {/* Vessel Category Filter Tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
          {[
            { id: 'all', label: 'الكل', icon: Ship },
            { id: 'boats', label: 'مراكب (Boats)', icon: Anchor },
            { id: 'submarines', label: 'غواصات (Submarines)', icon: Ship },
            { id: 'speeds', label: 'سبيد بووت (Speedboats)', icon: Gauge }
          ].map((cat) => {
            const isActive = filterType === cat.id;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[
                  styles.categoryChip,
                  { backgroundColor: isActive ? THEME.primary : THEME.background, borderColor: isActive ? THEME.primary : THEME.border }
                ]}
                onPress={() => setFilterType(cat.id)}
              >
                <cat.icon size={14} color={isActive ? '#fff' : THEME.textMuted} />
                <Text style={{ color: isActive ? '#fff' : THEME.text, fontWeight: isActive ? '800' : '600', fontSize: 12 }}>
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Export Options Toolbar (Image, Text, Excel) */}
        <View style={styles.exportToolbar}>
          <TouchableOpacity
            style={[styles.exportBtn, { backgroundColor: THEME.primary + '15', borderColor: THEME.primary }]}
            onPress={exportAsText}
          >
            <Copy size={16} color={THEME.primary} />
            <Text style={[styles.exportBtnText, { color: THEME.primary }]}>نص (Text)</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.exportBtn, { backgroundColor: THEME.success + '15', borderColor: THEME.success }]}
            onPress={exportToExcel}
          >
            <FileSpreadsheet size={16} color={THEME.success} />
            <Text style={[styles.exportBtnText, { color: THEME.success }]}>إكسيل (Excel)</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.exportBtn, { backgroundColor: THEME.warning + '15', borderColor: THEME.warning }]}
            onPress={exportAsImage}
          >
            <ImageIcon size={16} color={THEME.warning} />
            <Text style={[styles.exportBtnText, { color: THEME.warning }]}>صورة (Image)</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Trips List with Paginated FlatList */}
      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={THEME.primary} />
          <Text style={{ marginTop: 8, color: THEME.textMuted }}>جاري تحميل الرحلات...</Text>
        </View>
      ) : (
        <View style={{ flex: 1, backgroundColor: THEME.background }}>

          <FlatList
            data={filteredTrips.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)}
            keyExtractor={(item) => item.id?.toString() || item._id?.toString() || Math.random().toString()}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[THEME.primary]} />}
            contentContainerStyle={{ padding: spacing.md }}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text style={{ color: THEME.textMuted, fontSize: typography.base }}>لا توجد رحلات مسجلة</Text>
              </View>
            }
            ListFooterComponent={
              filteredTrips.length > PAGE_SIZE ? (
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
                      {page} / {Math.ceil(filteredTrips.length / PAGE_SIZE)}
                    </Text>
                    <Text style={[styles.pageTotalText, { color: THEME.textMuted }]}>
                      ({filteredTrips.length} رحلة)
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.pageBtn, { opacity: page >= Math.ceil(filteredTrips.length / PAGE_SIZE) ? 0.3 : 1 }]}
                    onPress={() => setPage(p => Math.min(Math.ceil(filteredTrips.length / PAGE_SIZE), p + 1))}
                    disabled={page >= Math.ceil(filteredTrips.length / PAGE_SIZE)}
                  >
                    <Text style={[styles.pageBtnText, { color: THEME.primary }]}>التالي →</Text>
                  </TouchableOpacity>
                </View>
              ) : null
            }
            renderItem={({ item }) => {
              const vesselName = item.boatId?.name || item.boat?.name || item.submarineId?.name || item.submarine?.name || item.speedId?.name || item.speed?.name || 'رحلة بحرية';
              const supplierName = item.supplierId?.name || item.supplier?.name || item.supplierName || 'غير محدد';
              const marinaName = item.marinaId?.name || item.marina?.name || item.marinaName || 'غير محدد';
              const formattedDate = formatTripDateTime(item.tripDate);

              return (
                <View style={[styles.tripCard, { backgroundColor: THEME.surface, borderColor: THEME.border }]}>
                  <View style={styles.tripHeader}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Ship size={20} color={THEME.primary} />
                      <Text style={[styles.tripTitle, { color: THEME.text }]}>{vesselName}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 12 }}>
                      <TouchableOpacity onPress={() => openEditModal(item)}>
                        <Edit3 size={18} color={THEME.primary} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDeleteTrip(item.id || item._id)}>
                        <Trash2 size={18} color={THEME.danger} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={styles.tripDetails}>
                    <Text style={[styles.detailItem, { color: THEME.textMuted }]}>
                      المرسى: <Text style={{ color: THEME.text, fontWeight: '700' }}>{marinaName}</Text>
                    </Text>

                    {/* Assigned Photographers */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                      <Camera size={14} color={THEME.primary} />
                      <Text style={[styles.detailItem, { color: THEME.textMuted, fontSize: typography.sm }]}>
                        المصورين:{' '}
                      </Text>
                      {item.photographers?.length > 0 ? (
                        <Text style={{ color: THEME.primary, fontWeight: '800', fontSize: typography.sm, flex: 1 }}>
                          {item.photographers.map(p => p.nickName || p.name || p.fullName).join(', ')}
                        </Text>
                      ) : (
                        <Text style={{ color: THEME.textMuted, fontStyle: 'italic', fontSize: typography.sm }}>
                          غير محدد
                        </Text>
                      )}
                    </View>
                  </View>
                </View>
              );
            }}
          />
        </View>
      )}

      {/* OFF-SCREEN PORTAL-STYLE FULL DATA IMAGE EXPORT TABLE */}
      <View style={{ position: 'absolute', left: -9999, top: -9999 }}>
        <ViewShot ref={exportTableRef} options={{ format: 'png', quality: 0.95 }} style={styles.exportCanvas}>
          <Text style={styles.exportCanvasTitle}>🚢 جدول عمل الرحلات البحرية</Text>
          {searchDate ? <Text style={styles.exportCanvasSubtitle}>تاريخ الرحلات: {searchDate}</Text> : null}
          
          <View style={styles.tableHeader}>
            <Text style={[styles.tableTh, { flex: 1 }]}>اسم المركب</Text>
            <Text style={[styles.tableTh, { flex: 1 }]}>الغواصة</Text>
            <Text style={[styles.tableTh, { flex: 1 }]}>Speed</Text>
            <Text style={[styles.tableTh, { flex: 1 }]}>المرسى</Text>
            <Text style={[styles.tableTh, { flex: 1.5 }]}>المصورين</Text>
            <Text style={[styles.tableTh, { flex: 1 }]}>الميعاد</Text>
          </View>

          {filteredTrips.map((trip, idx) => {
            const boatName = trip.boatId?.name || trip.boat?.name || '-';
            const subName = trip.submarineId?.name || trip.submarine?.name || '-';
            const speedName = trip.speedId?.name || trip.speed?.name || '-';
            const marinaName = trip.marinaId?.name || trip.marina?.name || trip.marinaName || '-';
            const photoList = trip.photographers?.length 
              ? trip.photographers.map(p => p.nickName || p.name || p.fullName).join(', ')
              : '-';
            const formattedDate = formatTripDateTime(trip.tripDate);

            return (
              <View key={trip.id || trip._id || idx} style={[styles.tableRow, idx % 2 === 1 && styles.tableRowAlt]}>
                <Text style={[styles.tableTd, { flex: 1, fontWeight: '800', color: '#111' }]}>{boatName}</Text>
                <Text style={[styles.tableTd, { flex: 1 }]}>{subName}</Text>
                <Text style={[styles.tableTd, { flex: 1 }]}>{speedName}</Text>
                <Text style={[styles.tableTd, { flex: 1 }]}>{marinaName}</Text>
                <Text style={[styles.tableTd, { flex: 1.5, fontSize: 11 }]}>{photoList}</Text>
                <Text style={[styles.tableTd, { flex: 1, fontWeight: '700', color: '#0284c7' }]}>{formattedDate}</Text>
              </View>
            );
          })}
        </ViewShot>
      </View>

      {/* Full Trip Edit Modal */}
      <Modal visible={!!editingTrip} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: THEME.surface, height: '85%' }]}>
            <View style={[styles.modalHeader, { borderBottomColor: THEME.border }]}>
              <Text style={[styles.modalTitle, { color: THEME.text }]}>تعديل كافة تفاصيل الرحلة</Text>
              <TouchableOpacity onPress={() => setEditingTrip(null)}>
                <X size={24} color={THEME.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ padding: spacing.md }}>
              {/* 1. Supplier */}
              <Text style={[styles.label, { color: THEME.text, marginBottom: 6 }]}>المورد (Supplier):</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                {suppliers.map(s => {
                  const isSelected = editSupplierId === (s._id || s.id);
                  return (
                    <TouchableOpacity
                      key={s._id || s.id}
                      style={[styles.pickerChip, { backgroundColor: isSelected ? THEME.primary : THEME.background, borderColor: isSelected ? THEME.primary : THEME.border }]}
                      onPress={() => {
                        setEditSupplierId(s._id || s.id);
                        setEditBoatId('');
                        setEditSubmarineId('');
                        setEditSpeedId('');
                      }}
                    >
                      <Text style={{ color: isSelected ? '#fff' : THEME.text, fontWeight: isSelected ? '800' : '600', fontSize: 12 }}>{s.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* 2. Boat */}
              <Text style={[styles.label, { color: THEME.text, marginBottom: 6 }]}>المركب (Boat):</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                <TouchableOpacity
                  style={[styles.pickerChip, { backgroundColor: !editBoatId ? THEME.primary : THEME.background, borderColor: THEME.border }]}
                  onPress={() => setEditBoatId('')}
                >
                  <Text style={{ color: !editBoatId ? '#fff' : THEME.text, fontWeight: '700', fontSize: 12 }}>بدون</Text>
                </TouchableOpacity>
                {boats.filter(b => !editSupplierId || (b.supplier?._id || b.supplier) === editSupplierId).map(b => {
                  const isSelected = editBoatId === (b._id || b.id);
                  return (
                    <TouchableOpacity
                      key={b._id || b.id}
                      style={[styles.pickerChip, { backgroundColor: isSelected ? THEME.primary : THEME.background, borderColor: isSelected ? THEME.primary : THEME.border }]}
                      onPress={() => setEditBoatId(b._id || b.id)}
                    >
                      <Text style={{ color: isSelected ? '#fff' : THEME.text, fontWeight: isSelected ? '800' : '600', fontSize: 12 }}>{b.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* 3. Submarine */}
              <Text style={[styles.label, { color: THEME.text, marginBottom: 6 }]}>الغواصة (Submarine):</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                <TouchableOpacity
                  style={[styles.pickerChip, { backgroundColor: !editSubmarineId ? THEME.primary : THEME.background, borderColor: THEME.border }]}
                  onPress={() => setEditSubmarineId('')}
                >
                  <Text style={{ color: !editSubmarineId ? '#fff' : THEME.text, fontWeight: '700', fontSize: 12 }}>بدون</Text>
                </TouchableOpacity>
                {submarines.filter(s => !editSupplierId || (s.supplier?._id || s.supplier) === editSupplierId).map(s => {
                  const isSelected = editSubmarineId === (s._id || s.id);
                  return (
                    <TouchableOpacity
                      key={s._id || s.id}
                      style={[styles.pickerChip, { backgroundColor: isSelected ? THEME.primary : THEME.background, borderColor: isSelected ? THEME.primary : THEME.border }]}
                      onPress={() => setEditSubmarineId(s._id || s.id)}
                    >
                      <Text style={{ color: isSelected ? '#fff' : THEME.text, fontWeight: isSelected ? '800' : '600', fontSize: 12 }}>{s.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* 4. Speedboat */}
              <Text style={[styles.label, { color: THEME.text, marginBottom: 6 }]}>السبيد بووت (Speedboat):</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                <TouchableOpacity
                  style={[styles.pickerChip, { backgroundColor: !editSpeedId ? THEME.primary : THEME.background, borderColor: THEME.border }]}
                  onPress={() => setEditSpeedId('')}
                >
                  <Text style={{ color: !editSpeedId ? '#fff' : THEME.text, fontWeight: '700', fontSize: 12 }}>بدون</Text>
                </TouchableOpacity>
                {speeds.filter(s => !editSupplierId || (s.supplier?._id || s.supplier) === editSupplierId).map(s => {
                  const isSelected = editSpeedId === (s._id || s.id);
                  return (
                    <TouchableOpacity
                      key={s._id || s.id}
                      style={[styles.pickerChip, { backgroundColor: isSelected ? THEME.primary : THEME.background, borderColor: isSelected ? THEME.primary : THEME.border }]}
                      onPress={() => setEditSpeedId(s._id || s.id)}
                    >
                      <Text style={{ color: isSelected ? '#fff' : THEME.text, fontWeight: isSelected ? '800' : '600', fontSize: 12 }}>{s.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* 5. Marina */}
              <Text style={[styles.label, { color: THEME.text, marginBottom: 6 }]}>المرسى (Marina):</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                <TouchableOpacity
                  style={[styles.pickerChip, { backgroundColor: !editMarinaId ? THEME.primary : THEME.background, borderColor: THEME.border }]}
                  onPress={() => setEditMarinaId('')}
                >
                  <Text style={{ color: !editMarinaId ? '#fff' : THEME.text, fontWeight: '700', fontSize: 12 }}>بدون</Text>
                </TouchableOpacity>
                {marinas.map(m => {
                  const isSelected = editMarinaId === (m._id || m.id);
                  return (
                    <TouchableOpacity
                      key={m._id || m.id}
                      style={[styles.pickerChip, { backgroundColor: isSelected ? THEME.primary : THEME.background, borderColor: isSelected ? THEME.primary : THEME.border }]}
                      onPress={() => setEditMarinaId(m._id || m.id)}
                    >
                      <Text style={{ color: isSelected ? '#fff' : THEME.text, fontWeight: isSelected ? '800' : '600', fontSize: 12 }}>{m.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* 6. Photographers */}
              <Text style={[styles.label, { color: THEME.text, marginBottom: 6 }]}>المصورين (Photographers):</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                {photographers.map(p => {
                  const pId = p._id || p.id;
                  const isSelected = editPhotographers.includes(pId);
                  return (
                    <TouchableOpacity
                      key={pId}
                      style={[styles.pickerChip, { backgroundColor: isSelected ? THEME.success : THEME.background, borderColor: isSelected ? THEME.success : THEME.border }]}
                      onPress={() => {
                        let next = [];
                        if (isSelected) {
                          next = editPhotographers.filter(x => x !== pId);
                        } else {
                          next = [...editPhotographers, pId];
                        }
                        setEditPhotographers(next);
                        if (next.length > 0) {
                          if (!editLeaderId || !next.includes(editLeaderId)) setEditLeaderId(next[0]);
                        } else {
                          setEditLeaderId('');
                        }
                      }}
                    >
                      {isSelected && <Check size={12} color="#fff" style={{ marginRight: 4 }} />}
                      <Text style={{ color: isSelected ? '#fff' : THEME.text, fontWeight: isSelected ? '800' : '600', fontSize: 12 }}>{p.nickName || p.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* 7. Trip Leader */}
              <Text style={[styles.label, { color: THEME.text, marginBottom: 6 }]}>قائد الرحلة (Trip Leader):</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
                {editPhotographers.length === 0 ? (
                  <Text style={{ color: THEME.textMuted, fontSize: 12, fontStyle: 'italic' }}>حدد المصورين أعلاه لاختيار القائد...</Text>
                ) : (
                  photographers.filter(p => editPhotographers.includes(p._id || p.id)).map(p => {
                    const pId = p._id || p.id;
                    const isSelected = editLeaderId === pId;
                    return (
                      <TouchableOpacity
                        key={pId}
                        style={[styles.pickerChip, { backgroundColor: isSelected ? THEME.primary : THEME.background, borderColor: isSelected ? THEME.primary : THEME.border }]}
                        onPress={() => setEditLeaderId(pId)}
                      >
                        <Text style={{ color: isSelected ? '#fff' : THEME.text, fontWeight: isSelected ? '800' : '600', fontSize: 12 }}>{p.nickName || p.name}</Text>
                      </TouchableOpacity>
                    );
                  })
                )}
              </ScrollView>

              {/* 8. Date & Time */}
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.label, { color: THEME.text }]}>التاريخ (YYYY-MM-DD):</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: THEME.background, color: THEME.text, borderColor: THEME.border }]}
                    value={editDate}
                    onChangeText={setEditDate}
                    placeholder="2026-08-01"
                    placeholderTextColor={THEME.textMuted}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.label, { color: THEME.text }]}>الوقت (HH:mm):</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: THEME.background, color: THEME.text, borderColor: THEME.border }]}
                    value={editTime}
                    onChangeText={setEditTime}
                    placeholder="09:00"
                    placeholderTextColor={THEME.textMuted}
                  />
                </View>
              </View>
            </ScrollView>

            <View style={[styles.modalFooter, { borderTopColor: THEME.border }]}>
              <TouchableOpacity style={[styles.btn, { backgroundColor: THEME.background }]} onPress={() => setEditingTrip(null)}>
                <Text style={{ color: THEME.text, fontWeight: '700' }}>إلغاء</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btn, { backgroundColor: THEME.primary }]} onPress={handleSaveEdit} disabled={updating}>
                {updating ? <ActivityIndicator color="#fff" size="small" /> : <Text style={{ color: '#fff', fontWeight: '700' }}>حفظ التعديلات</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Date Picker Modal ────────────────────────────────────────── */}
      <Modal
        visible={datePickerOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setDatePickerOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: THEME.surface }]}>
            <View style={[styles.modalHeader, { borderBottomColor: THEME.border }]}>
              <Text style={[styles.modalTitle, { color: THEME.text }]}>اختر تاريخ الفلترة</Text>
              <TouchableOpacity onPress={() => setDatePickerOpen(false)}>
                <X size={24} color={THEME.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={{ padding: spacing.md }}>
              {/* Year */}
              <Text style={[styles.label, { color: THEME.text, marginBottom: 6 }]}>السنة</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {YEARS.map(y => (
                    <TouchableOpacity
                      key={y}
                      onPress={() => setPickerYear(y)}
                      style={[styles.pickerChip, {
                        backgroundColor: pickerYear === y ? THEME.primary : THEME.background,
                        borderColor: pickerYear === y ? THEME.primary : THEME.border,
                      }]}
                    >
                      <Text style={{ color: pickerYear === y ? '#fff' : THEME.text, fontWeight: '700' }}>{y}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>

              {/* Month */}
              <Text style={[styles.label, { color: THEME.text, marginBottom: 6 }]}>الشهر</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {MONTHS.map(m => (
                    <TouchableOpacity
                      key={m.v}
                      onPress={() => { setPickerMonth(m.v); if (pickerDay > new Date(pickerYear, m.v, 0).getDate()) setPickerDay(1); }}
                      style={[styles.pickerChip, {
                        backgroundColor: pickerMonth === m.v ? THEME.primary : THEME.background,
                        borderColor: pickerMonth === m.v ? THEME.primary : THEME.border,
                      }]}
                    >
                      <Text style={{ color: pickerMonth === m.v ? '#fff' : THEME.text, fontWeight: '700', fontSize: 12 }}>{m.l}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>

              {/* Day */}
              <Text style={[styles.label, { color: THEME.text, marginBottom: 6 }]}>اليوم</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 20 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {DAYS.map(d => (
                    <TouchableOpacity
                      key={d}
                      onPress={() => setPickerDay(d)}
                      style={[styles.pickerChip, styles.pickerDayChip, {
                        backgroundColor: pickerDay === d ? THEME.primary : THEME.background,
                        borderColor: pickerDay === d ? THEME.primary : THEME.border,
                      }]}
                    >
                      <Text style={{ color: pickerDay === d ? '#fff' : THEME.text, fontWeight: '700' }}>{d}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>

              {/* Preview */}
              <View style={[styles.datePreview, { backgroundColor: THEME.primary + '15', borderColor: THEME.primary }]}>
                <Calendar size={16} color={THEME.primary} />
                <Text style={{ color: THEME.primary, fontWeight: '900', fontSize: 15, marginLeft: 8 }}>
                  {String(pickerYear)}-{String(pickerMonth).padStart(2, '0')}-{String(pickerDay).padStart(2, '0')}
                </Text>
              </View>
            </View>

            <View style={[styles.modalFooter, { borderTopColor: THEME.border }]}>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: THEME.background }]}
                onPress={() => { setDatePickerOpen(false); }}
              >
                <Text style={{ color: THEME.text, fontWeight: '700' }}>إلغاء</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: THEME.primary }]}
                onPress={applyDatePicker}
              >
                <Text style={{ color: '#fff', fontWeight: '700' }}>تطبيق الفلتر</Text>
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
  categoryScroll: { flexDirection: 'row', marginTop: 10, paddingBottom: 4 },
  categoryChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, marginRight: 8 },
  exportToolbar: { flexDirection: 'row', gap: 8, marginTop: 10, justifyContent: 'space-between' },
  exportBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8, borderWidth: 1, borderRadius: radius.md },
  exportBtnText: { fontSize: 12, fontWeight: '700' },
  tripCard: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md, ...shadows.sm },
  tripHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  tripTitle: { fontSize: typography.base, fontWeight: '800' },
  tripDetails: { gap: 4 },
  detailItem: { fontSize: typography.sm },
  emptyContainer: { alignItems: 'center', paddingVertical: 40 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, borderBottomWidth: 1 },
  modalTitle: { fontSize: typography.lg, fontWeight: '800' },
  label: { fontSize: typography.sm, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: radius.md, padding: 10, marginTop: 6, fontSize: typography.base },
  modalFooter: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, padding: spacing.md, borderTopWidth: 1 },
  btn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.md, justifyContent: 'center', alignItems: 'center' },
  paginationBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: spacing.md, marginTop: 4, marginBottom: 8 },
  pageBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.md },
  pageBtnText: { fontWeight: '800', fontSize: typography.sm },
  pageInfo: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.md },
  pageInfoText: { fontWeight: '900', fontSize: typography.base },
  pageTotalText: { fontSize: 11, fontWeight: '600' },
  dateBtnTrigger: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 14, height: 44 },
  dateBtnText: { flex: 1, fontSize: typography.base, fontWeight: '600' },
  pickerChip: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  pickerDayChip: { minWidth: 40, alignItems: 'center' },
  datePreview: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.md, padding: 12 },
  
  // Portal-style image export table
  exportCanvas: { backgroundColor: '#fff', padding: 20, width: 700 },
  exportCanvasTitle: { fontSize: 22, fontWeight: '900', color: '#0f172a', textAlign: 'center', marginBottom: 4 },
  exportCanvasSubtitle: { fontSize: 14, fontWeight: '700', color: '#64748b', textAlign: 'center', marginBottom: 16 },
  tableHeader: { flexDirection: 'row', backgroundColor: '#0284c7', paddingVertical: 10, paddingHorizontal: 8, borderRadius: 6, marginBottom: 4 },
  tableTh: { color: '#fff', fontWeight: '900', fontSize: 13, textAlign: 'center' },
  tableRow: { flexDirection: 'row', paddingVertical: 10, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: '#e2e8f0', alignItems: 'center' },
  tableRowAlt: { backgroundColor: '#f8fafc' },
  tableTd: { fontSize: 12, color: '#334155', textAlign: 'center' },
});

