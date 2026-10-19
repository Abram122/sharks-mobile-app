import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Modal, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import {
  boatService, submarineService, speedService,
  marinaService, supplierService, photographerService, tripService
} from '../../src/services/services';
import { Ship, Plus, Trash2, AlertCircle, Calendar, Clock, Anchor, Gauge, Check, Briefcase, MapPin, Camera, Crown, Sparkles, X, Copy, FileDown, Share2 } from 'lucide-react-native';
import { radius, typography, spacing, shadows } from '../../src/theme/tokens';
import AppHeader from '../../src/components/AppHeader';
import SmartSelect from '../../src/components/SmartSelect';
import CustomDateTimePickerModal from '../../src/components/CustomDateTimePickerModal';

import { combineTripDateTime, formatTime12h } from '../../src/utils/dateTimeUtils';

const generateClientTripId = () => `trip_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

const createEmptyTrip = (defaults = {}) => ({
  clientTripId: generateClientTripId(),
  supplierId: '',
  boatId: '',
  submarineId: '',
  speedId: '',
  marinaId: '',
  photographers: [],
  leaderId: '',
  tripDate: '',
  tripTime: '',
  ...defaults
});

export default function AddTripScreen() {
  const { isSuperAdmin, user } = useAuth();
  const { THEME } = useTheme();

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);

  // Default Date/Time Auto-fill tools
  const [defaultDate, setDefaultDate] = useState('');
  const [defaultTime, setDefaultTime] = useState('');

  // Native Picker Modal State: { type: 'master'|'trip', index?: number, mode: 'date'|'time' }
  const [activePicker, setActivePicker] = useState(null);

  // Metadata dropdown options
  const [boats, setBoats] = useState([]);
  const [submarines, setSubmarines] = useState([]);
  const [speeds, setSpeeds] = useState([]);
  const [marinas, setMarinas] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [photographers, setPhotographers] = useState([]);

  // Form trips array (support bulk adding with client-side unique idempotency IDs)
  const [trips, setTrips] = useState([createEmptyTrip()]);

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
    setTrips([...trips, createEmptyTrip({
      tripDate: defaultDate || '',
      tripTime: defaultTime || ''
    })]);
  };

  const removeTripRow = (index) => {
    if (trips.length === 1) return;
    const updated = trips.filter((_, i) => i !== index);
    setTrips(updated);
  };

  const duplicateTripRow = (index) => {
    const source = trips[index];
    const clone = {
      ...source,
      clientTripId: generateClientTripId(), // New unique clientTripId for deliberate duplicates
      photographers: Array.isArray(source.photographers) ? [...source.photographers] : []
    };
    const updated = [...trips];
    updated.splice(index + 1, 0, clone);
    setTrips(updated);
  };

  const handleExportJson = async () => {
    const filledTrips = trips.filter(
      (t) =>
        t.supplierId ||
        t.boatId ||
        t.submarineId ||
        t.speedId ||
        t.tripDate ||
        (Array.isArray(t.photographers) && t.photographers.length > 0)
    );

    if (filledTrips.length === 0) {
      Alert.alert('تنبيه', 'لا توجد بيانات رحلات لتصديرها. يرجى ملء بيانات رحلة واحدة على الأقل.');
      return;
    }

    try {
      const enrichedTrips = filledTrips.map((t) => {
        const supplierObj = suppliers.find((s) => (s.id || s._id) === t.supplierId);
        const boatObj = boats.find((b) => (b.id || b._id) === t.boatId);
        const subObj = submarines.find((s) => (s.id || s._id) === t.submarineId);
        const speedObj = speeds.find((s) => (s.id || s._id) === t.speedId);
        const marinaObj = marinas.find((m) => (m.id || m._id) === t.marinaId);
        const leaderObj = photographers.find((p) => (p.id || p._id) === t.leaderId);

        return {
          clientTripId: t.clientTripId || generateClientTripId(),
          supplierId: t.supplierId || '',
          supplierName: supplierObj?.name || '',
          boatId: t.boatId || '',
          boatName: boatObj?.name || '',
          submarineId: t.submarineId || '',
          submarineName: subObj?.name || '',
          speedId: t.speedId || '',
          speedName: speedObj?.name || '',
          marinaId: t.marinaId || '',
          marinaName: marinaObj?.name || '',
          photographers: Array.isArray(t.photographers) ? t.photographers : [],
          leaderId: t.leaderId || '',
          leaderName: leaderObj?.nickName || leaderObj?.name || leaderObj?.fullName || '',
          tripDate: t.tripDate || '',
          tripTime: t.tripTime || ''
        };
      });

      const exportPayload = {
        source: 'sharks-mobile',
        version: '1.0',
        exportedAt: new Date().toISOString(),
        tripsCount: enrichedTrips.length,
        trips: enrichedTrips
      };

      const jsonString = JSON.stringify(exportPayload, null, 2);
      const dateStr = new Date().toISOString().slice(0, 10);
      const fileName = `sharks_trips_${dateStr}_${Date.now()}.json`;

      let fileSaved = false;
      let targetUri = null;

      // Try saving to local file system
      try {
        const dir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
        if (dir) {
          targetUri = `${dir}${fileName}`;
          await FileSystem.writeAsStringAsync(targetUri, jsonString, {
            encoding: FileSystem.EncodingType?.UTF8 || 'utf8'
          });
          fileSaved = true;
        }
      } catch (fsErr) {
        console.warn('[ExportJSON] FileSystem error, falling back to Share sheet:', fsErr);
      }

      // Try native file sharing
      if (fileSaved && targetUri) {
        try {
          const canShare = await Sharing.isAvailableAsync();
          if (canShare) {
            await Sharing.shareAsync(targetUri, {
              mimeType: 'application/json',
              dialogTitle: 'تصدير بيانات الرحلات (Export JSON)',
              UTI: 'public.json'
            });
            return;
          }
        } catch (shareErr) {
          console.warn('[ExportJSON] Sharing.shareAsync failed, trying Share.share text fallback:', shareErr);
        }
      }

      // Fallback: Share raw JSON text via React Native core Share sheet
      await Share.share({
        title: 'Sharks Trips Export',
        message: jsonString
      });
    } catch (exportErr) {
      console.error('[ExportJSON] Error:', exportErr);
      Alert.alert('خطأ في التصدير', exportErr?.message || 'حدث خطأ أثناء تصدير ملف JSON');
    }
  };

  const handleSubmit = async () => {
    if (isSubmittingRef.current || submitting) return;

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

    isSubmittingRef.current = true;
    setSubmitting(true);
    try {
      const formattedTrips = trips.map((t) => {
        const finalDateTime = combineTripDateTime(t.tripDate, t.tripTime);

        return {
          clientTripId: t.clientTripId || generateClientTripId(),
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

      const response = await tripService.createBulk({ trips: formattedTrips });
      const msg = response?.data?.message || 'تمت إضافة وتحديث الرحلات بنجاح!';
      const isDuplicateOnly = response?.data?.duplicatesSkipped > 0 && response?.data?.createdCount === 0;
      Alert.alert(isDuplicateOnly ? 'تنبيه تكرار | Duplicate Notice' : 'نجاح | Success', msg);
      setTrips([createEmptyTrip()]);
    } catch (err) {
      const isNetworkError = err.code === 'ECONNABORTED' || err.message?.includes('Network Error') || !err.response;
      const errorMsg = isNetworkError
        ? 'حدث بطء أو انقطاع في الاتصال. تم إرسال الطلب، يرجى مراجعة جدول الرحلات للتأكد من وصولها قبل إعادة الإرسال.'
        : (err.response?.data?.message || err.message || 'فشل حفظ الرحلات');
      Alert.alert(isNetworkError ? 'تنبيه اتصال' : 'خطأ', errorMsg);
    } finally {
      setSubmitting(false);
      isSubmittingRef.current = false;
    }
  };

  if (!user) {
    return null;
  }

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
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <View style={[styles.autoFillIconBox, { backgroundColor: THEME.primary + '15' }]}>
                  <Sparkles size={18} color={THEME.primary} />
                </View>
                <Text style={[styles.autoFillTitle, { color: THEME.primary }]}>التاريخ والوقت الافتراضي (Auto-Fill)</Text>
              </View>
              <TouchableOpacity
                style={[styles.exportTopBtn, { backgroundColor: THEME.primary + '15', borderColor: THEME.primary + '30' }]}
                onPress={handleExportJson}
                activeOpacity={0.7}
              >
                <FileDown size={14} color={THEME.primary} />
                <Text style={[styles.exportTopBtnText, { color: THEME.primary }]}>تصدير JSON</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.autoFillInputsRow}>
              <TouchableOpacity
                style={[styles.dateSelectBtn, { backgroundColor: THEME.background, borderColor: defaultDate ? THEME.primary : THEME.border }]}
                onPress={() => setActivePicker({ type: 'master', mode: 'date' })}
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
                onPress={() => setActivePicker({ type: 'master', mode: 'time' })}
              >
                <Clock size={16} color={defaultTime ? THEME.primary : THEME.textMuted} />
                <Text style={{ color: defaultTime ? THEME.text : THEME.textMuted, fontWeight: defaultTime ? '700' : '400', fontSize: 13, flex: 1 }}>
                  {defaultTime ? formatTime12h(defaultTime, true) : 'اختر الوقت...'}
                </Text>
                {defaultTime ? (
                  <TouchableOpacity onPress={() => setDefaultTime('')}><X size={14} color={THEME.textMuted} /></TouchableOpacity>
                ) : null}
              </TouchableOpacity>
            </View>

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
            <View key={trip.clientTripId || idx} style={[styles.tripCardContainer, { backgroundColor: THEME.surface, borderColor: THEME.border }]}>
              {/* Trip Card Header Badge */}
              <View style={[styles.tripCardHeader, { borderBottomColor: THEME.border }]}>
                <View style={styles.tripBadgeContainer}>
                  <View style={[styles.badgeDot, { backgroundColor: THEME.primary }]} />
                  <Text style={[styles.tripCardTitle, { color: THEME.primary }]}>رحلة #{idx + 1}</Text>
                </View>

                <View style={styles.headerActionsRow}>
                  <TouchableOpacity
                    onPress={() => duplicateTripRow(idx)}
                    style={[styles.duplicateCardBtn, { backgroundColor: THEME.primary + '15', borderColor: THEME.primary + '30' }]}
                    activeOpacity={0.7}
                  >
                    <Copy size={14} color={THEME.primary} />
                    <Text style={[styles.duplicateCardText, { color: THEME.primary }]}>تكرار</Text>
                  </TouchableOpacity>

                  {trips.length > 1 && (
                    <TouchableOpacity onPress={() => removeTripRow(idx)} style={styles.deleteCardBtn} activeOpacity={0.7}>
                      <Trash2 size={18} color={THEME.danger} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              <View style={{ padding: spacing.md, gap: 4 }}>
                {/* 1. Supplier */}
                <SmartSelect
                  label="المورد (Supplier) *"
                  value={trip.supplierId}
                  options={suppliers.map(s => ({ value: s.id || s._id, label: s.name }))}
                  onSelect={(val) => {
                    handleUpdateTrip(idx, 'supplierId', val);
                    handleUpdateTrip(idx, 'boatId', '');
                    handleUpdateTrip(idx, 'submarineId', '');
                    handleUpdateTrip(idx, 'speedId', '');
                  }}
                  placeholder="اختر المورد..."
                  searchPlaceholder="بحث في الموردين..."
                  icon={Briefcase}
                />

                {/* 2. Boat */}
                <SmartSelect
                  label="المركب (Boat)"
                  value={trip.boatId}
                  options={boats.filter(b => (b.supplier?._id || b.supplier) === trip.supplierId).map(b => ({ value: b._id || b.id, label: b.name }))}
                  onSelect={(val) => handleUpdateTrip(idx, 'boatId', val)}
                  placeholder={!trip.supplierId ? 'اختر المورد أولاً...' : 'اختر المركب...'}
                  searchPlaceholder="بحث في المراكب..."
                  disabled={!trip.supplierId}
                  icon={Anchor}
                />

                {/* 3. Submarine */}
                <SmartSelect
                  label="الغواصة (Submarine)"
                  value={trip.submarineId}
                  options={submarines.filter(s => (s.supplier?._id || s.supplier) === trip.supplierId).map(s => ({ value: s._id || s.id, label: s.name }))}
                  onSelect={(val) => handleUpdateTrip(idx, 'submarineId', val)}
                  placeholder={!trip.supplierId ? 'اختر المورد أولاً...' : 'اختر الغواصة...'}
                  searchPlaceholder="بحث في الغواصات..."
                  disabled={!trip.supplierId}
                  icon={Ship}
                />

                {/* 4. Speedboat */}
                <SmartSelect
                  label="السبيد بووت (Speedboat)"
                  value={trip.speedId}
                  options={speeds.filter(s => (s.supplier?._id || s.supplier) === trip.supplierId).map(s => ({ value: s._id || s.id, label: s.name }))}
                  onSelect={(val) => handleUpdateTrip(idx, 'speedId', val)}
                  placeholder={!trip.supplierId ? 'اختر المورد أولاً...' : 'اختر السبيد بووت...'}
                  searchPlaceholder="بحث في السبيد بووت..."
                  disabled={!trip.supplierId}
                  icon={Gauge}
                />

                {/* 5. Marina */}
                <SmartSelect
                  label="المرسى (Marina)"
                  value={trip.marinaId}
                  options={marinas.map(m => ({ value: m.id || m._id, label: m.name }))}
                  onSelect={(val) => handleUpdateTrip(idx, 'marinaId', val)}
                  placeholder="اختر المرسى..."
                  searchPlaceholder="بحث في المراسي..."
                  icon={MapPin}
                />

                {/* Date & Time Inputs Row (Native Picker Triggers) */}
                <View style={styles.dateTimeInputsRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.fieldLabel, { color: THEME.text, marginBottom: 4 }]}>التاريخ *</Text>
                    <TouchableOpacity
                      style={[styles.selectTrigger, { backgroundColor: THEME.background, borderColor: trip.tripDate ? THEME.primary : THEME.border }]}
                      onPress={() => setActivePicker({ type: 'trip', index: idx, mode: 'date' })}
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
                      onPress={() => setActivePicker({ type: 'trip', index: idx, mode: 'time' })}
                    >
                      <Clock size={16} color={trip.tripTime ? THEME.primary : THEME.textMuted} style={{ marginRight: 6 }} />
                      <Text style={{ color: trip.tripTime ? THEME.text : THEME.textMuted, fontWeight: trip.tripTime ? '700' : '400', fontSize: 13, flex: 1 }}>
                        {trip.tripTime ? formatTime12h(trip.tripTime, true) : 'اختر الوقت...'}
                      </Text>
                      {trip.tripTime ? (
                        <TouchableOpacity onPress={() => handleUpdateTrip(idx, 'tripTime', '')}><X size={14} color={THEME.textMuted} /></TouchableOpacity>
                      ) : null}
                    </TouchableOpacity>
                  </View>
                </View>

                {/* 6. Photographers (Multi-Select with Search & Leader Tagging) */}
                <SmartSelect
                  label="المصورين (Photographers)"
                  value={trip.photographers || []}
                  options={photographers.map(p => ({ value: p.id || p._id, label: p.nickName || p.name || p.fullName }))}
                  onSelect={(valArray) => {
                    handleUpdateTrip(idx, 'photographers', valArray);
                    if (valArray.length > 0) {
                      if (!trip.leaderId || !valArray.includes(trip.leaderId)) {
                        handleUpdateTrip(idx, 'leaderId', valArray[0]);
                      }
                    } else {
                      handleUpdateTrip(idx, 'leaderId', '');
                    }
                  }}
                  isMulti={true}
                  placeholder="حدد مصورين الرحلة..."
                  searchPlaceholder="بحث في المصورين..."
                  icon={Camera}
                  leaderId={trip.leaderId}
                  onLeaderSelect={(leadId) => handleUpdateTrip(idx, 'leaderId', leadId)}
                  leaderLabel="القائد"
                />

                {/* 7. Trip Leader */}
                {(trip.photographers || []).length > 1 && (
                  <SmartSelect
                    label="قائد الرحلة (Trip Leader)"
                    value={trip.leaderId}
                    options={photographers
                      .filter(p => (trip.photographers || []).includes(p.id || p._id))
                      .map(p => ({ value: p.id || p._id, label: p.nickName || p.name || p.fullName }))}
                    onSelect={(val) => handleUpdateTrip(idx, 'leaderId', val)}
                    placeholder="اختر قائد الرحلة..."
                    searchPlaceholder="بحث في القادة..."
                    icon={Crown}
                  />
                )}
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

          {/* Export JSON Action Button */}
          <TouchableOpacity
            style={[styles.exportBottomBtn, { backgroundColor: THEME.surface, borderColor: THEME.primary + '50' }]}
            onPress={handleExportJson}
            activeOpacity={0.7}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Share2 size={18} color={THEME.primary} />
              <Text style={[styles.exportBottomBtnText, { color: THEME.primary }]}>تصدير الرحلات المكتوبة كـ JSON</Text>
            </View>
          </TouchableOpacity>

          {/* Custom DateTimePicker Handler */}
          {activePicker && (
            <CustomDateTimePickerModal
              visible={!!activePicker}
              mode={activePicker.mode}
              value={(() => {
                if (activePicker.type === 'master') {
                  return activePicker.mode === 'date' ? defaultDate : defaultTime;
                } else if (activePicker.type === 'trip' && typeof activePicker.index === 'number') {
                  const t = trips[activePicker.index];
                  return activePicker.mode === 'date' ? t?.tripDate : t?.tripTime;
                }
                return '';
              })()}
              onCancel={() => setActivePicker(null)}
              onConfirm={(selectedVal) => {
                const pickerState = activePicker;
                setActivePicker(null);
                if (selectedVal) {
                  if (pickerState.type === 'master') {
                    if (pickerState.mode === 'date') {
                      setDefaultDate(selectedVal);
                    } else {
                      setDefaultTime(selectedVal);
                    }
                  } else if (pickerState.type === 'trip' && typeof pickerState.index === 'number') {
                    if (pickerState.mode === 'date') {
                      handleUpdateTrip(pickerState.index, 'tripDate', selectedVal);
                    } else {
                      handleUpdateTrip(pickerState.index, 'tripTime', selectedVal);
                    }
                  }
                }
              }}
            />
          )}
        </ScrollView>
      )}

      {/* Blocking Submission Modal Overlay */}
      <Modal visible={submitting} transparent animationType="fade">
        <View style={styles.submittingModalOverlay}>
          <View style={[styles.submittingModalBox, { backgroundColor: THEME.surface }]}>
            <ActivityIndicator size="large" color={THEME.primary} />
            <Text style={[styles.submittingModalTitle, { color: THEME.text }]}>جاري حفظ الرحلات...</Text>
            <Text style={[styles.submittingModalSubtitle, { color: THEME.textMuted }]}>يرجى الانتظار، جاري معالجة وتثبيت الرحلات على السيرفر</Text>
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
  headerActionsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  duplicateCardBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.sm, borderWidth: 1 },
  duplicateCardText: { fontSize: 12, fontWeight: '800' },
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

  // Submitting Blocking Modal
  submittingModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  submittingModalBox: { width: '100%', maxWidth: 320, borderRadius: radius.lg, padding: 24, alignItems: 'center', ...shadows.lg },
  submittingModalTitle: { fontSize: typography.base, fontWeight: '800', marginTop: 16, textAlign: 'center' },
  submittingModalSubtitle: { fontSize: 12, fontWeight: '600', marginTop: 6, textAlign: 'center', lineHeight: 18 },
  
  // Export Buttons
  exportTopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  exportTopBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  exportBottomBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    marginBottom: spacing.xl,
    ...shadows.sm,
  },
  exportBottomBtnText: {
    fontSize: typography.sm,
    fontWeight: '800',
  },
});


