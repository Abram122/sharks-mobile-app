import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, ActivityIndicator, Alert, Modal
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import {
  boatService, submarineService, speedService,
  marinaService, supplierService, photographerService, tripService
} from '../../src/services/services';
import {
  Ship, Plus, Trash2, AlertCircle, ChevronLeft, Calendar, Clock, Anchor, Gauge,
  Check, Briefcase, MapPin, Camera, Crown, Sparkles, Layers, Search, X
} from 'lucide-react-native';
import { radius, typography, spacing, shadows } from '../../src/theme/tokens';
import AppHeader from '../../src/components/AppHeader';

const EMPTY_TRIP = {
  supplierId: '',
  boatId: '',
  submarineId: '',
  speedId: '',
  marinaId: '',
  photographers: [],
  leaderId: '',
  tripDate: '',
  tripTime: ''
};

export default function AddTripScreen() {
  const { user } = useAuth();
  const { THEME } = useTheme();
  const router = useRouter();

  const isSuperAdmin = (user?.role || user?.admin?.role) === 'super-admin' || (user?.role || user?.admin?.role) === 'superadmin';

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Default Date/Time Auto-fill tools
  const [defaultDate, setDefaultDate] = useState('');
  const [defaultTime, setDefaultTime] = useState('');

  // Metadata dropdown options
  const [boats, setBoats] = useState([]);
  const [submarines, setSubmarines] = useState([]);
  const [speeds, setSpeeds] = useState([]);
  const [marinas, setMarinas] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [photographers, setPhotographers] = useState([]);

  // Form trips array (support bulk adding)
  const [trips, setTrips] = useState([{ ...EMPTY_TRIP }]);

  useEffect(() => {
    fetchMetadata();
  }, []);

  const fetchMetadata = async () => {
    setLoading(true);
    try {
      const [b, s, spd, m, sp, ph] = await Promise.all([
        boatService.getAll().catch(() => ({ data: [] })),
        submarineService.getAll().catch(() => ({ data: [] })),
        speedService.getAll().catch(() => ({ data: [] })),
        marinaService.getAll().catch(() => ({ data: [] })),
        supplierService.getAll().catch(() => ({ data: [] })),
        photographerService.getAll().catch(() => ({ data: [] }))
      ]);

      const getArr = (r) => (Array.isArray(r.data) ? r.data : r.data?.data || []);
      setBoats(getArr(b));
      setSubmarines(getArr(s));
      setSpeeds(getArr(spd));
      setMarinas(getArr(m));
      setSuppliers(getArr(sp).filter((x) => x.status === 'active' || !x.status));
      setPhotographers(getArr(ph).filter((x) => !x.partiallyRemoved && x.status === 'Active'));
    } catch (err) {
      Alert.alert('خطأ', 'فشل في تحميل بيانات السفر والرحلات');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateTrip = (index, field, value) => {
    const updated = [...trips];
    updated[index][field] = value;
    // If supplier changes, reset dependent vessel selections (Boat, Submarine, Speedboat) like in portal
    if (field === 'supplierId') {
      updated[index].boatId = '';
      updated[index].submarineId = '';
      updated[index].speedId = '';
    }
    setTrips(updated);
  };

  const togglePhotographerInTrip = (index, pId) => {
    const updated = [...trips];
    const currentList = updated[index].photographers || [];
    let newList = [];
    if (currentList.includes(pId)) {
      newList = currentList.filter(id => id !== pId);
    } else {
      newList = [...currentList, pId];
    }
    updated[index].photographers = newList;

    // Auto-set leader logic:
    // If no leader selected, default to the first photographer in the list
    if (newList.length > 0) {
      if (!updated[index].leaderId || !newList.includes(updated[index].leaderId)) {
        updated[index].leaderId = newList[0];
      }
    } else {
      updated[index].leaderId = '';
    }

    setTrips(updated);
  };

  // ── Inline Selector State (activeSelectField: { tripIndex, field }) ──────────
  const [activeSelectField, setActiveSelectField] = useState(null);
  const [inlineSearchQuery, setInlineSearchQuery] = useState('');

  // Date & Time Picker Modal State
  // pickerTarget: { type: 'master'|'trip', index?: number, field: 'date'|'time' }
  const [datePickerTarget, setDatePickerTarget] = useState(null);
  const now = new Date();
  const [pYear, setPYear] = useState(now.getFullYear());
  const [pMonth, setPMonth] = useState(now.getMonth() + 1);
  const [pDay, setPDay] = useState(now.getDate());

  const [timePickerTarget, setTimePickerTarget] = useState(null);
  const [pHour, setPHour] = useState('09');
  const [pMinute, setPMinute] = useState('00');

  const YEARS = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i);
  const MONTHS = [
    { v: 1, l: 'يناير' }, { v: 2, l: 'فبراير' }, { v: 3, l: 'مارس' },
    { v: 4, l: 'أبريل' }, { v: 5, l: 'مايو' }, { v: 6, l: 'يونيو' },
    { v: 7, l: 'يوليو' }, { v: 8, l: 'أغسطس' }, { v: 9, l: 'سبتمبر' },
    { v: 10, l: 'أكتوبر' }, { v: 11, l: 'نوفمبر' }, { v: 12, l: 'ديسمبر' },
  ];
  const daysInM = new Date(pYear, pMonth, 0).getDate();
  const DAYS = Array.from({ length: daysInM }, (_, i) => i + 1);

  const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
  const MINUTES = ['00', '15', '30', '45'];

  const applySelectedDateFor = (targetType, index) => {
    const formatted = `${pYear}-${String(pMonth).padStart(2, '0')}-${String(pDay).padStart(2, '0')}`;
    if (targetType === 'master') {
      setDefaultDate(formatted);
    } else if (targetType === 'trip' && typeof index === 'number') {
      handleUpdateTrip(index, 'tripDate', formatted);
    }
    setActiveSelectField(null);
  };

  const applySelectedTimeFor = (targetType, index) => {
    const formatted = `${pHour}:${pMinute}`;
    if (targetType === 'master') {
      setDefaultTime(formatted);
    } else if (targetType === 'trip' && typeof index === 'number') {
      handleUpdateTrip(index, 'tripTime', formatted);
    }
    setActiveSelectField(null);
  };

  const toggleInlineSelect = (tripIndex, field) => {
    if (activeSelectField && activeSelectField.tripIndex === tripIndex && activeSelectField.field === field) {
      setActiveSelectField(null);
    } else {
      setActiveSelectField({ tripIndex, field });
      setInlineSearchQuery('');
    }
  };

  const getSelectedName = (options, selectedId) => {
    if (!selectedId) return null;
    const found = options.find(o => (o.id || o._id) === selectedId);
    return found?.name || null;
  };
  const applyDefaultDateTimeToAll = () => {
    if (!defaultDate && !defaultTime) {
      Alert.alert('تنبيه', 'يرجى إدخال التاريخ أو الوقت الافتراضي أولاً');
      return;
    }
    const updated = trips.map((t) => ({
      ...t,
      tripDate: defaultDate || t.tripDate,
      tripTime: defaultTime || t.tripTime
    }));
    setTrips(updated);
    Alert.alert('تم التطبيق', 'تم تطبيق التاريخ والوقت على جميع الرحلات في القائمة');
  };

  const addTripRow = () => {
    setTrips([...trips, {
      ...EMPTY_TRIP,
      tripDate: defaultDate || '',
      tripTime: defaultTime || ''
    }]);
  };

  const removeTripRow = (index) => {
    if (trips.length === 1) return;
    const updated = trips.filter((_, i) => i !== index);
    setTrips(updated);
  };

  const handleSubmit = async () => {
    for (let i = 0; i < trips.length; i++) {
      if (!trips[i].supplierId) {
        Alert.alert('تنبيه', `يرجى اختيار المورد للرحلة رقم #${i + 1}`);
        return;
      }
      if (!trips[i].tripDate) {
        Alert.alert('تنبيه', `يرجى تحديد تاريخ الرحلة رقم #${i + 1}`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const formattedTrips = trips.map((t) => {
        let finalDateTime = null;
        if (t.tripDate && t.tripTime) {
          finalDateTime = `${t.tripDate}T${t.tripTime}`;
        } else if (t.tripDate) {
          finalDateTime = `${t.tripDate}T00:00`;
        }

        return {
          supplierId: t.supplierId,
          boatId: t.boatId || null,
          submarineId: t.submarineId || null,
          speedId: t.speedId || null,
          marinaId: t.marinaId || null,
          leaderId: t.leaderId || null,
          photographers: Array.isArray(t.photographers) ? t.photographers : [],
          tripDate: finalDateTime || null
        };
      });

      await tripService.createBulk({ trips: formattedTrips });
      Alert.alert('نجاح', 'تمت إضافة جميع الرحلات بنجاح!');
      setTrips([{ ...EMPTY_TRIP }]);
    } catch (err) {
      Alert.alert('خطأ', err.response?.data?.message || err.message || 'فشل إضافة الرحلة');
    } finally {
      setSubmitting(false);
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
      <AppHeader title="إضافة رحلات بحرية" subtitle="تخطيط وتنظيم رحلات البحر وتوزيع طاقم العمل" />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={THEME.primary} />
          <Text style={{ color: THEME.textMuted, marginTop: 12, fontWeight: '700' }}>جاري تحميل التجهيزات...</Text>
        </View>
      ) : (
        <ScrollView style={styles.container} contentContainerStyle={{ padding: spacing.md, paddingBottom: 40 }}>
          {/* Master Date & Time Auto-Fill Bar */}
          <View style={[styles.masterAutoFillCard, { backgroundColor: THEME.surface, borderColor: THEME.primary + '30' }]}>
            <View style={styles.autoFillHeader}>
              <View style={[styles.autoFillIconBox, { backgroundColor: THEME.primary + '15' }]}>
                <Sparkles size={18} color={THEME.primary} />
              </View>
              <Text style={[styles.autoFillTitle, { color: THEME.primary }]}>التاريخ والوقت الافتراضي (Auto-Fill)</Text>
            </View>

            <View style={styles.autoFillInputsRow}>
              <TouchableOpacity
                style={[styles.dateSelectBtn, { backgroundColor: THEME.background, borderColor: defaultDate ? THEME.primary : THEME.border }]}
                onPress={() => toggleInlineSelect('master', 'date')}
              >
                <Calendar size={16} color={defaultDate ? THEME.primary : THEME.textMuted} />
                <Text style={{ color: defaultDate ? THEME.text : THEME.textMuted, fontWeight: defaultDate ? '700' : '400', fontSize: 13, flex: 1 }}>
                  {defaultDate || 'اختر التاريخ...'}
                </Text>
                {defaultDate ? (
                  <TouchableOpacity onPress={() => setDefaultDate('')}><X size={14} color={THEME.textMuted} /></TouchableOpacity>
                ) : null}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.dateSelectBtn, { backgroundColor: THEME.background, borderColor: defaultTime ? THEME.primary : THEME.border }]}
                onPress={() => toggleInlineSelect('master', 'time')}
              >
                <Clock size={16} color={defaultTime ? THEME.primary : THEME.textMuted} />
                <Text style={{ color: defaultTime ? THEME.text : THEME.textMuted, fontWeight: defaultTime ? '700' : '400', fontSize: 13, flex: 1 }}>
                  {defaultTime || 'اختر الوقت...'}
                </Text>
                {defaultTime ? (
                  <TouchableOpacity onPress={() => setDefaultTime('')}><X size={14} color={THEME.textMuted} /></TouchableOpacity>
                ) : null}
              </TouchableOpacity>
            </View>

            {/* Master Inline Date Picker */}
            {activeSelectField?.tripIndex === 'master' && activeSelectField?.field === 'date' && (
              <View style={[styles.inlinePickerCard, { backgroundColor: THEME.background, borderColor: THEME.primary, marginTop: 10 }]}>
                <Text style={[styles.fieldLabel, { color: THEME.text, marginBottom: 4 }]}>السنة</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {YEARS.map(y => (
                      <TouchableOpacity key={y} onPress={() => setPYear(y)} style={[styles.pickerChipItem, { backgroundColor: pYear === y ? THEME.primary : THEME.surface, borderColor: pYear === y ? THEME.primary : THEME.border }]}>
                        <Text style={{ color: pYear === y ? '#fff' : THEME.text, fontWeight: '700', fontSize: 12 }}>{y}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>

                <Text style={[styles.fieldLabel, { color: THEME.text, marginBottom: 4 }]}>الشهر</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {MONTHS.map(m => (
                      <TouchableOpacity key={m.v} onPress={() => { setPMonth(m.v); if (pDay > new Date(pYear, m.v, 0).getDate()) setPDay(1); }} style={[styles.pickerChipItem, { backgroundColor: pMonth === m.v ? THEME.primary : THEME.surface, borderColor: pMonth === m.v ? THEME.primary : THEME.border }]}>
                        <Text style={{ color: pMonth === m.v ? '#fff' : THEME.text, fontWeight: '700', fontSize: 11 }}>{m.l}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>

                <Text style={[styles.fieldLabel, { color: THEME.text, marginBottom: 4 }]}>اليوم</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {DAYS.map(d => (
                      <TouchableOpacity key={d} onPress={() => setPDay(d)} style={[styles.pickerChipItem, { minWidth: 34, alignItems: 'center', backgroundColor: pDay === d ? THEME.primary : THEME.surface, borderColor: pDay === d ? THEME.primary : THEME.border }]}>
                        <Text style={{ color: pDay === d ? '#fff' : THEME.text, fontWeight: '700', fontSize: 12 }}>{d}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>

                <TouchableOpacity style={[styles.applyMasterBtn, { backgroundColor: THEME.primary, marginTop: 4 }]} onPress={() => applySelectedDateFor('master')}>
                  <Check size={16} color="#fff" />
                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>تأكيد التاريخ الافتراضي</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Master Inline Time Picker */}
            {activeSelectField?.tripIndex === 'master' && activeSelectField?.field === 'time' && (
              <View style={[styles.inlinePickerCard, { backgroundColor: THEME.background, borderColor: THEME.primary, marginTop: 10 }]}>
                <Text style={[styles.fieldLabel, { color: THEME.text, marginBottom: 4 }]}>الساعة</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {HOURS.map(h => (
                      <TouchableOpacity key={h} onPress={() => setPHour(h)} style={[styles.pickerChipItem, { minWidth: 40, alignItems: 'center', backgroundColor: pHour === h ? THEME.primary : THEME.surface, borderColor: pHour === h ? THEME.primary : THEME.border }]}>
                        <Text style={{ color: pHour === h ? '#fff' : THEME.text, fontWeight: '700', fontSize: 12 }}>{h}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>

                <Text style={[styles.fieldLabel, { color: THEME.text, marginBottom: 4 }]}>الدقيقة</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {MINUTES.map(m => (
                      <TouchableOpacity key={m} onPress={() => setPMinute(m)} style={[styles.pickerChipItem, { minWidth: 44, alignItems: 'center', backgroundColor: pMinute === m ? THEME.primary : THEME.surface, borderColor: pMinute === m ? THEME.primary : THEME.border }]}>
                        <Text style={{ color: pMinute === m ? '#fff' : THEME.text, fontWeight: '700', fontSize: 12 }}>:{m}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>

                <TouchableOpacity style={[styles.applyMasterBtn, { backgroundColor: THEME.primary, marginTop: 4 }]} onPress={() => applySelectedTimeFor('master')}>
                  <Check size={16} color="#fff" />
                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>تأكيد الوقت الافتراضي</Text>
                </TouchableOpacity>
              </View>
            )}

            <TouchableOpacity
              style={[styles.applyMasterBtn, { backgroundColor: THEME.primary }]}
              onPress={applyDefaultDateTimeToAll}
              activeOpacity={0.8}
            >
              <Check size={18} color="#fff" />
              <Text style={styles.applyMasterText}>تطبيق على جميع الرحلات في القائمة</Text>
            </TouchableOpacity>
          </View>

          {/* Trip Cards List */}
          {trips.map((trip, idx) => (
            <View key={idx} style={[styles.tripCardContainer, { backgroundColor: THEME.surface, borderColor: THEME.border }]}>
              {/* Trip Card Header Badge */}
              <View style={[styles.tripCardHeader, { borderBottomColor: THEME.border }]}>
                <View style={styles.tripBadgeContainer}>
                  <View style={[styles.badgeDot, { backgroundColor: THEME.primary }]} />
                  <Text style={[styles.tripCardTitle, { color: THEME.primary }]}>رحلة #{idx + 1}</Text>
                </View>

                {trips.length > 1 && (
                  <TouchableOpacity onPress={() => removeTripRow(idx)} style={styles.deleteCardBtn}>
                    <Trash2 size={18} color={THEME.danger} />
                  </TouchableOpacity>
                )}
              </View>

              <View style={{ padding: spacing.md }}>
                {/* 1. Supplier */}
                <View style={styles.fieldHeaderRow}>
                  <Briefcase size={16} color={THEME.primary} />
                  <Text style={[styles.fieldLabel, { color: THEME.text }]}>المورد (Supplier) *</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                  {suppliers.map((s) => {
                    const isSelected = trip.supplierId === (s.id || s._id);
                    return (
                      <TouchableOpacity
                        key={s.id || s._id}
                        style={[
                          styles.premiumChip,
                          {
                            backgroundColor: isSelected ? THEME.primary : THEME.background,
                            borderColor: isSelected ? THEME.primary : THEME.border
                          }
                        ]}
                        onPress={() => handleUpdateTrip(idx, 'supplierId', s.id || s._id)}
                      >
                        {isSelected && <Check size={14} color="#fff" style={{ marginRight: 4 }} />}
                        <Text style={{ color: isSelected ? '#fff' : THEME.text, fontWeight: isSelected ? '800' : '600', fontSize: 13 }}>
                          {s.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {/* 2. Boat — Inline Searchable Select (Filtered by Supplier) */}
                <View style={[styles.fieldHeaderRow, { marginTop: 14 }]}>
                  <Anchor size={16} color={THEME.primary} />
                  <Text style={[styles.fieldLabel, { color: THEME.text }]}>المركب (Boat)</Text>
                </View>
                <TouchableOpacity
                  style={[styles.selectTrigger, { backgroundColor: THEME.background, borderColor: trip.boatId ? THEME.primary : THEME.border, opacity: !trip.supplierId ? 0.5 : 1 }]}
                  onPress={() => {
                    if (!trip.supplierId) {
                      Alert.alert('تنبيه', 'يرجى اختيار المورد أولاً لخدمة المركب');
                      return;
                    }
                    toggleInlineSelect(idx, 'boatId');
                  }}
                >
                  <Text style={{ color: trip.boatId ? THEME.text : THEME.textMuted, fontWeight: trip.boatId ? '700' : '400', flex: 1 }}>
                    {!trip.supplierId
                      ? 'اختر المورد أولاً...'
                      : (getSelectedName(boats, trip.boatId) || 'اضغط لاختيار مركب...')}
                  </Text>
                  {trip.boatId
                    ? <TouchableOpacity onPress={() => handleUpdateTrip(idx, 'boatId', '')}><X size={16} color={THEME.textMuted} /></TouchableOpacity>
                    : <ChevronLeft size={16} color={THEME.textMuted} style={{ transform: [{ rotate: activeSelectField?.tripIndex === idx && activeSelectField?.field === 'boatId' ? '90deg' : '270deg' }] }} />
                  }
                </TouchableOpacity>
                {activeSelectField?.tripIndex === idx && activeSelectField?.field === 'boatId' && (
                  <View style={[styles.inlinePickerCard, { backgroundColor: THEME.background, borderColor: THEME.primary }]}>
                    <View style={styles.inlineSearchBar}>
                      <Search size={14} color={THEME.textMuted} />
                      <TextInput
                        style={[styles.inlineSearchInput, { color: THEME.text }]}
                        placeholder="ابحث عن مركب..."
                        placeholderTextColor={THEME.textMuted}
                        value={inlineSearchQuery}
                        onChangeText={setInlineSearchQuery}
                      />
                    </View>
                    <ScrollView nestedScrollEnabled style={{ maxHeight: 180 }}>
                      {[{ _id: '', name: 'بدون مركب' }, ...boats.filter(b => (b.supplier?._id || b.supplier) === trip.supplierId)]
                        .filter(b => b.name.toLowerCase().includes(inlineSearchQuery.toLowerCase()))
                        .map(b => (
                          <TouchableOpacity
                            key={b._id || b.id || 'none'}
                            style={[styles.inlineOptionRow, trip.boatId === (b._id || b.id) && { backgroundColor: THEME.primary + '15' }]}
                            onPress={() => { handleUpdateTrip(idx, 'boatId', b._id || b.id || ''); setActiveSelectField(null); }}
                          >
                            <Text style={{ color: trip.boatId === (b._id || b.id) ? THEME.primary : THEME.text, fontWeight: trip.boatId === (b._id || b.id) ? '800' : '500', fontSize: 13 }}>
                              {b.name}
                            </Text>
                            {trip.boatId === (b._id || b.id) && <Check size={16} color={THEME.primary} />}
                          </TouchableOpacity>
                        ))}
                    </ScrollView>
                  </View>
                )}

                {/* 3. Submarine — Inline Searchable Select (Filtered by Supplier) */}
                <View style={[styles.fieldHeaderRow, { marginTop: 14 }]}>
                  <Ship size={16} color={THEME.primary} />
                  <Text style={[styles.fieldLabel, { color: THEME.text }]}>الغواصة (Submarine)</Text>
                </View>
                <TouchableOpacity
                  style={[styles.selectTrigger, { backgroundColor: THEME.background, borderColor: trip.submarineId ? THEME.primary : THEME.border, opacity: !trip.supplierId ? 0.5 : 1 }]}
                  onPress={() => {
                    if (!trip.supplierId) {
                      Alert.alert('تنبيه', 'يرجى اختيار المورد أولاً لخدمة الغواصة');
                      return;
                    }
                    toggleInlineSelect(idx, 'submarineId');
                  }}
                >
                  <Text style={{ color: trip.submarineId ? THEME.text : THEME.textMuted, fontWeight: trip.submarineId ? '700' : '400', flex: 1 }}>
                    {!trip.supplierId
                      ? 'اختر المورد أولاً...'
                      : (getSelectedName(submarines, trip.submarineId) || 'اضغط لاختيار غواصة...')}
                  </Text>
                  {trip.submarineId
                    ? <TouchableOpacity onPress={() => handleUpdateTrip(idx, 'submarineId', '')}><X size={16} color={THEME.textMuted} /></TouchableOpacity>
                    : <ChevronLeft size={16} color={THEME.textMuted} style={{ transform: [{ rotate: activeSelectField?.tripIndex === idx && activeSelectField?.field === 'submarineId' ? '90deg' : '270deg' }] }} />
                  }
                </TouchableOpacity>
                {activeSelectField?.tripIndex === idx && activeSelectField?.field === 'submarineId' && (
                  <View style={[styles.inlinePickerCard, { backgroundColor: THEME.background, borderColor: THEME.primary }]}>
                    <View style={styles.inlineSearchBar}>
                      <Search size={14} color={THEME.textMuted} />
                      <TextInput
                        style={[styles.inlineSearchInput, { color: THEME.text }]}
                        placeholder="ابحث عن غواصة..."
                        placeholderTextColor={THEME.textMuted}
                        value={inlineSearchQuery}
                        onChangeText={setInlineSearchQuery}
                      />
                    </View>
                    <ScrollView nestedScrollEnabled style={{ maxHeight: 180 }}>
                      {[{ _id: '', name: 'بدون غواصة' }, ...submarines.filter(s => (s.supplier?._id || s.supplier) === trip.supplierId)]
                        .filter(s => s.name.toLowerCase().includes(inlineSearchQuery.toLowerCase()))
                        .map(sub => (
                          <TouchableOpacity
                            key={sub._id || sub.id || 'none'}
                            style={[styles.inlineOptionRow, trip.submarineId === (sub._id || sub.id) && { backgroundColor: THEME.primary + '15' }]}
                            onPress={() => { handleUpdateTrip(idx, 'submarineId', sub._id || sub.id || ''); setActiveSelectField(null); }}
                          >
                            <Text style={{ color: trip.submarineId === (sub._id || sub.id) ? THEME.primary : THEME.text, fontWeight: trip.submarineId === (sub._id || sub.id) ? '800' : '500', fontSize: 13 }}>
                              {sub.name}
                            </Text>
                            {trip.submarineId === (sub._id || sub.id) && <Check size={16} color={THEME.primary} />}
                          </TouchableOpacity>
                        ))}
                    </ScrollView>
                  </View>
                )}

                {/* 4. Speedboat — Inline Searchable Select (Filtered by Supplier) */}
                <View style={[styles.fieldHeaderRow, { marginTop: 14 }]}>
                  <Gauge size={16} color={THEME.primary} />
                  <Text style={[styles.fieldLabel, { color: THEME.text }]}>السبيد بووت (Speedboat)</Text>
                </View>
                <TouchableOpacity
                  style={[styles.selectTrigger, { backgroundColor: THEME.background, borderColor: trip.speedId ? THEME.primary : THEME.border, opacity: !trip.supplierId ? 0.5 : 1 }]}
                  onPress={() => {
                    if (!trip.supplierId) {
                      Alert.alert('تنبيه', 'يرجى اختيار المورد أولاً لخدمة السبيد بووت');
                      return;
                    }
                    toggleInlineSelect(idx, 'speedId');
                  }}
                >
                  <Text style={{ color: trip.speedId ? THEME.text : THEME.textMuted, fontWeight: trip.speedId ? '700' : '400', flex: 1 }}>
                    {!trip.supplierId
                      ? 'اختر المورد أولاً...'
                      : (getSelectedName(speeds, trip.speedId) || 'اضغط لاختيار سبيد بووت...')}
                  </Text>
                  {trip.speedId
                    ? <TouchableOpacity onPress={() => handleUpdateTrip(idx, 'speedId', '')}><X size={16} color={THEME.textMuted} /></TouchableOpacity>
                    : <ChevronLeft size={16} color={THEME.textMuted} style={{ transform: [{ rotate: activeSelectField?.tripIndex === idx && activeSelectField?.field === 'speedId' ? '90deg' : '270deg' }] }} />
                  }
                </TouchableOpacity>
                {activeSelectField?.tripIndex === idx && activeSelectField?.field === 'speedId' && (
                  <View style={[styles.inlinePickerCard, { backgroundColor: THEME.background, borderColor: THEME.primary }]}>
                    <View style={styles.inlineSearchBar}>
                      <Search size={14} color={THEME.textMuted} />
                      <TextInput
                        style={[styles.inlineSearchInput, { color: THEME.text }]}
                        placeholder="ابحث عن سبيد بووت..."
                        placeholderTextColor={THEME.textMuted}
                        value={inlineSearchQuery}
                        onChangeText={setInlineSearchQuery}
                      />
                    </View>
                    <ScrollView nestedScrollEnabled style={{ maxHeight: 180 }}>
                      {[{ _id: '', name: 'بدون سبيد بووت' }, ...speeds.filter(s => (s.supplier?._id || s.supplier) === trip.supplierId)]
                        .filter(s => s.name.toLowerCase().includes(inlineSearchQuery.toLowerCase()))
                        .map(sp => (
                          <TouchableOpacity
                            key={sp._id || sp.id || 'none'}
                            style={[styles.inlineOptionRow, trip.speedId === (sp._id || sp.id) && { backgroundColor: THEME.primary + '15' }]}
                            onPress={() => { handleUpdateTrip(idx, 'speedId', sp._id || sp.id || ''); setActiveSelectField(null); }}
                          >
                            <Text style={{ color: trip.speedId === (sp._id || sp.id) ? THEME.primary : THEME.text, fontWeight: trip.speedId === (sp._id || sp.id) ? '800' : '500', fontSize: 13 }}>
                              {sp.name}
                            </Text>
                            {trip.speedId === (sp._id || sp.id) && <Check size={16} color={THEME.primary} />}
                          </TouchableOpacity>
                        ))}
                    </ScrollView>
                  </View>
                )}

                {/* 5. Marina — Inline Searchable Select */}
                <View style={[styles.fieldHeaderRow, { marginTop: 14 }]}>
                  <MapPin size={16} color={THEME.primary} />
                  <Text style={[styles.fieldLabel, { color: THEME.text }]}>المرسى (Marina)</Text>
                </View>
                <TouchableOpacity
                  style={[styles.selectTrigger, { backgroundColor: THEME.background, borderColor: trip.marinaId ? THEME.primary : THEME.border }]}
                  onPress={() => toggleInlineSelect(idx, 'marinaId')}
                >
                  <Text style={{ color: trip.marinaId ? THEME.text : THEME.textMuted, fontWeight: trip.marinaId ? '700' : '400', flex: 1 }}>
                    {getSelectedName(marinas, trip.marinaId) || 'اضغط لاختيار المرسى...'}
                  </Text>
                  {trip.marinaId
                    ? <TouchableOpacity onPress={() => handleUpdateTrip(idx, 'marinaId', '')}><X size={16} color={THEME.textMuted} /></TouchableOpacity>
                    : <ChevronLeft size={16} color={THEME.textMuted} style={{ transform: [{ rotate: activeSelectField?.tripIndex === idx && activeSelectField?.field === 'marinaId' ? '90deg' : '270deg' }] }} />
                  }
                </TouchableOpacity>
                {activeSelectField?.tripIndex === idx && activeSelectField?.field === 'marinaId' && (
                  <View style={[styles.inlinePickerCard, { backgroundColor: THEME.background, borderColor: THEME.primary }]}>
                    <View style={styles.inlineSearchBar}>
                      <Search size={14} color={THEME.textMuted} />
                      <TextInput
                        style={[styles.inlineSearchInput, { color: THEME.text }]}
                        placeholder="ابحث عن مرسى..."
                        placeholderTextColor={THEME.textMuted}
                        value={inlineSearchQuery}
                        onChangeText={setInlineSearchQuery}
                      />
                    </View>
                    <ScrollView nestedScrollEnabled style={{ maxHeight: 180 }}>
                      {[{ _id: '', name: 'بدون مرسى' }, ...marinas]
                        .filter(m => m.name.toLowerCase().includes(inlineSearchQuery.toLowerCase()))
                        .map(m => (
                          <TouchableOpacity
                            key={m._id || m.id || 'none'}
                            style={[styles.inlineOptionRow, trip.marinaId === (m._id || m.id) && { backgroundColor: THEME.primary + '15' }]}
                            onPress={() => { handleUpdateTrip(idx, 'marinaId', m._id || m.id || ''); setActiveSelectField(null); }}
                          >
                            <Text style={{ color: trip.marinaId === (m._id || m.id) ? THEME.primary : THEME.text, fontWeight: trip.marinaId === (m._id || m.id) ? '800' : '500', fontSize: 13 }}>
                              {m.name}
                            </Text>
                            {trip.marinaId === (m._id || m.id) && <Check size={16} color={THEME.primary} />}
                          </TouchableOpacity>
                        ))}
                    </ScrollView>
                  </View>
                )}

                {/* Date & Time Inputs Row (Inline Pickers) */}
                <View style={styles.dateTimeInputsRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.fieldLabel, { color: THEME.text, marginBottom: 4 }]}>التاريخ *</Text>
                    <TouchableOpacity
                      style={[styles.selectTrigger, { backgroundColor: THEME.background, borderColor: trip.tripDate ? THEME.primary : THEME.border }]}
                      onPress={() => toggleInlineSelect(idx, 'date')}
                    >
                      <Calendar size={16} color={trip.tripDate ? THEME.primary : THEME.textMuted} style={{ marginRight: 6 }} />
                      <Text style={{ color: trip.tripDate ? THEME.text : THEME.textMuted, fontWeight: trip.tripDate ? '700' : '400', fontSize: 13, flex: 1 }}>
                        {trip.tripDate || 'اختر التاريخ...'}
                      </Text>
                      {trip.tripDate ? (
                        <TouchableOpacity onPress={() => handleUpdateTrip(idx, 'tripDate', '')}><X size={14} color={THEME.textMuted} /></TouchableOpacity>
                      ) : null}
                    </TouchableOpacity>
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={[styles.fieldLabel, { color: THEME.text, marginBottom: 4 }]}>الوقت (اختياري)</Text>
                    <TouchableOpacity
                      style={[styles.selectTrigger, { backgroundColor: THEME.background, borderColor: trip.tripTime ? THEME.primary : THEME.border }]}
                      onPress={() => toggleInlineSelect(idx, 'time')}
                    >
                      <Clock size={16} color={trip.tripTime ? THEME.primary : THEME.textMuted} style={{ marginRight: 6 }} />
                      <Text style={{ color: trip.tripTime ? THEME.text : THEME.textMuted, fontWeight: trip.tripTime ? '700' : '400', fontSize: 13, flex: 1 }}>
                        {trip.tripTime || 'اختر الوقت...'}
                      </Text>
                      {trip.tripTime ? (
                        <TouchableOpacity onPress={() => handleUpdateTrip(idx, 'tripTime', '')}><X size={14} color={THEME.textMuted} /></TouchableOpacity>
                      ) : null}
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Inline Date Picker Card for Trip Card */}
                {activeSelectField?.tripIndex === idx && activeSelectField?.field === 'date' && (
                  <View style={[styles.inlinePickerCard, { backgroundColor: THEME.background, borderColor: THEME.primary, marginTop: 8 }]}>
                    <Text style={[styles.fieldLabel, { color: THEME.text, marginBottom: 4 }]}>السنة</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 6 }}>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        {YEARS.map(y => (
                          <TouchableOpacity key={y} onPress={() => setPYear(y)} style={[styles.pickerChipItem, { backgroundColor: pYear === y ? THEME.primary : THEME.surface, borderColor: pYear === y ? THEME.primary : THEME.border }]}>
                            <Text style={{ color: pYear === y ? '#fff' : THEME.text, fontWeight: '700', fontSize: 12 }}>{y}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </ScrollView>

                    <Text style={[styles.fieldLabel, { color: THEME.text, marginBottom: 4 }]}>الشهر</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 6 }}>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        {MONTHS.map(m => (
                          <TouchableOpacity key={m.v} onPress={() => { setPMonth(m.v); if (pDay > new Date(pYear, m.v, 0).getDate()) setPDay(1); }} style={[styles.pickerChipItem, { backgroundColor: pMonth === m.v ? THEME.primary : THEME.surface, borderColor: pMonth === m.v ? THEME.primary : THEME.border }]}>
                            <Text style={{ color: pMonth === m.v ? '#fff' : THEME.text, fontWeight: '700', fontSize: 11 }}>{m.l}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </ScrollView>

                    <Text style={[styles.fieldLabel, { color: THEME.text, marginBottom: 4 }]}>اليوم</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        {DAYS.map(d => (
                          <TouchableOpacity key={d} onPress={() => setPDay(d)} style={[styles.pickerChipItem, { minWidth: 34, alignItems: 'center', backgroundColor: pDay === d ? THEME.primary : THEME.surface, borderColor: pDay === d ? THEME.primary : THEME.border }]}>
                            <Text style={{ color: pDay === d ? '#fff' : THEME.text, fontWeight: '700', fontSize: 12 }}>{d}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </ScrollView>

                    <TouchableOpacity style={[styles.applyMasterBtn, { backgroundColor: THEME.primary, marginTop: 4 }]} onPress={() => applySelectedDateFor('trip', idx)}>
                      <Check size={16} color="#fff" />
                      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>تأكيد تاريخ الرحلة</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Inline Time Picker Card for Trip Card */}
                {activeSelectField?.tripIndex === idx && activeSelectField?.field === 'time' && (
                  <View style={[styles.inlinePickerCard, { backgroundColor: THEME.background, borderColor: THEME.primary, marginTop: 8 }]}>
                    <Text style={[styles.fieldLabel, { color: THEME.text, marginBottom: 4 }]}>الساعة</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 6 }}>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        {HOURS.map(h => (
                          <TouchableOpacity key={h} onPress={() => setPHour(h)} style={[styles.pickerChipItem, { minWidth: 40, alignItems: 'center', backgroundColor: pHour === h ? THEME.primary : THEME.surface, borderColor: pHour === h ? THEME.primary : THEME.border }]}>
                            <Text style={{ color: pHour === h ? '#fff' : THEME.text, fontWeight: '700', fontSize: 12 }}>{h}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </ScrollView>

                    <Text style={[styles.fieldLabel, { color: THEME.text, marginBottom: 4 }]}>الدقيقة</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        {MINUTES.map(m => (
                          <TouchableOpacity key={m} onPress={() => setPMinute(m)} style={[styles.pickerChipItem, { minWidth: 44, alignItems: 'center', backgroundColor: pMinute === m ? THEME.primary : THEME.surface, borderColor: pMinute === m ? THEME.primary : THEME.border }]}>
                            <Text style={{ color: pMinute === m ? '#fff' : THEME.text, fontWeight: '700', fontSize: 12 }}>:{m}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </ScrollView>

                    <TouchableOpacity style={[styles.applyMasterBtn, { backgroundColor: THEME.primary, marginTop: 4 }]} onPress={() => applySelectedTimeFor('trip', idx)}>
                      <Check size={16} color="#fff" />
                      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>تأكيد وقت الرحلة</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Marina */}
                <View style={[styles.fieldHeaderRow, { marginTop: 14 }]}>
                  <MapPin size={16} color={THEME.primary} />
                  <Text style={[styles.fieldLabel, { color: THEME.text }]}>المرسى (Marina)</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                  <TouchableOpacity
                    style={[styles.premiumChip, { backgroundColor: !trip.marinaId ? THEME.primary : THEME.background, borderColor: THEME.border }]}
                    onPress={() => handleUpdateTrip(idx, 'marinaId', '')}
                  >
                    {!trip.marinaId && <Check size={14} color="#fff" style={{ marginRight: 4 }} />}
                    <Text style={{ color: !trip.marinaId ? '#fff' : THEME.text, fontWeight: '700', fontSize: 13 }}>بدون</Text>
                  </TouchableOpacity>
                  {marinas.map((m) => {
                    const isSelected = trip.marinaId === (m.id || m._id);
                    return (
                      <TouchableOpacity
                        key={m.id || m._id}
                        style={[styles.premiumChip, { backgroundColor: isSelected ? THEME.primary : THEME.background, borderColor: isSelected ? THEME.primary : THEME.border }]}
                        onPress={() => handleUpdateTrip(idx, 'marinaId', m.id || m._id)}
                      >
                        {isSelected && <Check size={14} color="#fff" style={{ marginRight: 4 }} />}
                        <Text style={{ color: isSelected ? '#fff' : THEME.text, fontWeight: isSelected ? '800' : '600', fontSize: 13 }}>{m.name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {/* Photographers Multi Selection — Inline Searchable Select */}
                <View style={[styles.fieldHeaderRow, { marginTop: 14 }]}>
                  <Camera size={16} color={THEME.primary} />
                  <Text style={[styles.fieldLabel, { color: THEME.text }]}>المصورين (Photographers)</Text>
                </View>
                <TouchableOpacity
                  style={[styles.selectTrigger, {
                    backgroundColor: THEME.background,
                    borderColor: (trip.photographers || []).length > 0 ? THEME.success : THEME.border
                  }]}
                  onPress={() => toggleInlineSelect(idx, 'photographers')}
                >
                  <Text style={{ color: (trip.photographers || []).length > 0 ? THEME.text : THEME.textMuted, fontWeight: (trip.photographers || []).length > 0 ? '700' : '400', flex: 1 }}>
                    {(trip.photographers || []).length > 0
                      ? `${(trip.photographers || []).length} مصور محدد`
                      : 'اضغط لاختيار المصورين...'}
                  </Text>
                  <ChevronLeft size={16} color={THEME.textMuted} style={{ transform: [{ rotate: activeSelectField?.tripIndex === idx && activeSelectField?.field === 'photographers' ? '90deg' : '270deg' }] }} />
                </TouchableOpacity>

                {activeSelectField?.tripIndex === idx && activeSelectField?.field === 'photographers' && (
                  <View style={[styles.inlinePickerCard, { backgroundColor: THEME.background, borderColor: THEME.success }]}>
                    <View style={styles.inlineSearchBar}>
                      <Search size={14} color={THEME.textMuted} />
                      <TextInput
                        style={[styles.inlineSearchInput, { color: THEME.text }]}
                        placeholder="ابحث عن مصور..."
                        placeholderTextColor={THEME.textMuted}
                        value={inlineSearchQuery}
                        onChangeText={setInlineSearchQuery}
                      />
                    </View>
                    <ScrollView nestedScrollEnabled style={{ maxHeight: 200 }}>
                      {photographers
                        .filter(p => (p.nickName || p.name || p.fullName || '').toLowerCase().includes(inlineSearchQuery.toLowerCase()))
                        .map(p => {
                          const pId = p.id || p._id;
                          const isSelected = (trip.photographers || []).includes(pId);
                          return (
                            <TouchableOpacity
                              key={pId}
                              style={[styles.inlineOptionRow, isSelected && { backgroundColor: THEME.success + '15' }]}
                              onPress={() => togglePhotographerInTrip(idx, pId)}
                            >
                              <Text style={{ color: isSelected ? THEME.success : THEME.text, fontWeight: isSelected ? '800' : '500', fontSize: 13 }}>
                                {p.nickName || p.name || p.fullName}
                              </Text>
                              {isSelected && <Check size={16} color={THEME.success} />}
                            </TouchableOpacity>
                          );
                        })}
                    </ScrollView>
                  </View>
                )}

                {/* Show selected photographer names as small badges */}
                {(trip.photographers || []).length > 0 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
                    {(trip.photographers || []).map(pId => {
                      const ph = photographers.find(p => (p.id || p._id) === pId);
                      if (!ph) return null;
                      return (
                        <View key={pId} style={[styles.selectedBadge, { backgroundColor: THEME.success + '20', borderColor: THEME.success }]}>
                          <Text style={{ color: THEME.success, fontSize: 11, fontWeight: '700' }}>{ph.nickName || ph.name}</Text>
                          <TouchableOpacity onPress={() => togglePhotographerInTrip(idx, pId)}>
                            <X size={12} color={THEME.success} />
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                  </ScrollView>
                )}

                {/* Trip Leader (Strictly from selected photographers) */}
                <View style={[styles.fieldHeaderRow, { marginTop: 14 }]}>
                  <Crown size={16} color={THEME.primary} />
                  <Text style={[styles.fieldLabel, { color: THEME.text }]}>قائد الرحلة (Trip Leader)</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                  {(!trip.photographers || trip.photographers.length === 0) ? (
                    <Text style={{ color: THEME.textMuted, fontSize: 12, fontStyle: 'italic', paddingVertical: 4 }}>
                      قم باختيار المصورين أولاً لتحديد قائد الرحلات...
                    </Text>
                  ) : (
                    photographers
                      .filter(p => (trip.photographers || []).includes(p.id || p._id))
                      .map((p) => {
                        const isSelected = trip.leaderId === (p.id || p._id);
                        return (
                          <TouchableOpacity
                            key={p.id || p._id}
                            style={[styles.premiumChip, { backgroundColor: isSelected ? THEME.primary : THEME.background, borderColor: isSelected ? THEME.primary : THEME.border }]}
                            onPress={() => handleUpdateTrip(idx, 'leaderId', p.id || p._id)}
                          >
                            {isSelected && <Check size={14} color="#fff" style={{ marginRight: 4 }} />}
                            <Text style={{ color: isSelected ? '#fff' : THEME.text, fontWeight: isSelected ? '800' : '600', fontSize: 13 }}>
                              {p.nickName || p.name}
                            </Text>
                          </TouchableOpacity>
                        );
                      })
                  )}
                </ScrollView>
              </View>
            </View>
          ))}

          {/* Add Row Button */}
          <TouchableOpacity
            style={[styles.addRowBtn, { backgroundColor: THEME.surface, borderColor: THEME.primary }]}
            onPress={addTripRow}
            activeOpacity={0.7}
          >
            <Plus size={20} color={THEME.primary} />
            <Text style={[styles.addRowText, { color: THEME.primary }]}>إضافة رحلة بحرية أخرى للقائمة</Text>
          </TouchableOpacity>

          {/* Submit Action Button */}
          <TouchableOpacity
            style={[styles.submitBtn, { backgroundColor: THEME.primary }]}
            onPress={handleSubmit}
            disabled={submitting}
            activeOpacity={0.8}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Check size={20} color="#fff" />
                <Text style={styles.submitBtnText}>حفظ وتأكيد جميع الرحلات</Text>
              </View>
            )}
          </TouchableOpacity>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  unauthText: { marginTop: 12, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  headerContainer: { paddingHorizontal: spacing.md, paddingVertical: 14, borderBottomWidth: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitleContainer: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerIconBadge: { width: 42, height: 42, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: typography.lg, fontWeight: '900' },
  headerSubtitle: { fontSize: 11, marginTop: 2, fontWeight: '600' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: { width: 38, height: 38, borderRadius: radius.md, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  masterAutoFillCard: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md, ...shadows.sm },
  autoFillHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  autoFillIconBox: { width: 32, height: 32, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  autoFillTitle: { fontSize: typography.sm, fontWeight: '800' },
  autoFillInputsRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  inputWithIcon: { flex: 1, position: 'relative', justifyContent: 'center' },
  inputLeftIcon: { position: 'absolute', right: 12, zIndex: 1 },
  input: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, fontSize: typography.base },
  applyMasterBtn: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, paddingVertical: 12, borderRadius: radius.md, marginTop: 12, ...shadows.sm },
  applyMasterText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  tripCardContainer: { borderWidth: 1, borderRadius: radius.md, marginBottom: spacing.md, ...shadows.sm, overflow: 'hidden' },
  tripCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: 12, borderBottomWidth: 1 },
  tripBadgeContainer: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badgeDot: { width: 8, height: 8, borderRadius: 4 },
  tripCardTitle: { fontSize: typography.base, fontWeight: '900' },
  deleteCardBtn: { padding: 4 },
  fieldHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  fieldLabel: { fontSize: typography.sm, fontWeight: '700' },
  chipScroll: { flexDirection: 'row', marginVertical: 4 },
  premiumChip: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, marginRight: 8 },
  dateTimeInputsRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  addRowBtn: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, borderWidth: 1.5, borderStyle: 'dashed', padding: spacing.md, borderRadius: radius.md, marginBottom: spacing.md },
  addRowText: { fontWeight: '800', fontSize: typography.base },
  submitBtn: { padding: spacing.md, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xl, ...shadows.md },
  submitBtnText: { color: '#fff', fontSize: typography.base, fontWeight: '900' },
  selectTrigger: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 2 },
  selectedBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4, marginRight: 6 },
  
  // Inline Dropdown Picker
  inlinePickerCard: { borderWidth: 1.5, borderRadius: radius.md, marginTop: 6, marginBottom: 8, padding: 8 },
  inlineSearchBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#eee' },
  inlineSearchInput: { flex: 1, fontSize: 13, paddingVertical: 4, paddingHorizontal: 6 },
  inlineOptionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 6, marginVertical: 1 },
  dateSelectBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10 },
  
  // Date & Time Picker Modals
  pickerModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  pickerModalContent: { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 20 },
  pickerModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, borderBottomWidth: 1 },
  pickerModalTitle: { fontSize: typography.lg, fontWeight: '800' },
  pickerChipItem: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  datePreviewBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.md, padding: 12, justifyContent: 'center' },
  pickerModalFooter: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, padding: spacing.md, borderTopWidth: 1 },
  pickerBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.md, justifyContent: 'center', alignItems: 'center' },
});


