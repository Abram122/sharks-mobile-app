import { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Modal,
  FlatList, ActivityIndicator, Alert, Platform
} from 'react-native';
import { blePrinter } from '../services/blePrinter';
import { colors, spacing, radius, typography, shadows } from '../theme/tokens';

export default function PrinterModal({ ticket, onClose }) {
  const [scanning, setScanning] = useState(false);
  const [devices, setDevices] = useState([]);
  const [printing, setPrinting] = useState(false);
  const [savedId, setSavedId] = useState(null);
  const [scanDone, setScanDone] = useState(false);
  const [selectedLang, setSelectedLang] = useState('en');

  const LANGUAGES = [
    { id: 'en', label: 'EN' },
    { id: 'de', label: 'DE' },
    { id: 'ru', label: 'RU' },
    { id: 'fr', label: 'FR' },
    { id: 'it', label: 'IT' },
    { id: 'cs', label: 'CS' },
    { id: 'pl', label: 'PL' },
    { id: 'ro', label: 'RO' },
    { id: 'hu', label: 'HU' },
    { id: 'ar', label: 'AR' },
  ];

  // Load saved printer on mount
  useEffect(() => {
    blePrinter.getSavedPrinterId().then(setSavedId);
  }, []);

  const startScan = async () => {
    setDevices([]);
    setScanDone(false);

    // Android 12+ (API 31+): show permission rationale before initiating BLE scan
    if (Platform.OS === 'android' && Platform.Version >= 31) {
      const proceed = await new Promise((resolve) => {
        Alert.alert(
          'تصريح البلوتوث',
          'يحتاج التطبيق إلى صلاحية البلوتوث للبحث عن الطابعات الحرارية القريبة والاتصال بها.',
          [
            { text: 'إلغاء', style: 'cancel', onPress: () => resolve(false) },
            { text: 'السماح', onPress: () => resolve(true) },
          ]
        );
      });
      if (!proceed) return;
    }

    try {
      setScanning(true);
      await blePrinter.scanAndPick(
        (device) => setDevices((prev) => {
          if (prev.find((d) => d.id === device.id)) return prev;
          return [...prev, device];
        })
      );
      setScanning(false);
      setScanDone(true);
    } catch (err) {
      setScanning(false);
      setScanDone(false);
      Alert.alert('❌ خطأ في البلوتوث', err.message);
    }
  };

  const printTo = async (deviceId) => {
    setPrinting(true);
    try {
      await blePrinter.print(ticket, deviceId, selectedLang);
      await blePrinter.savePrinterId(deviceId);
      setSavedId(deviceId);
      Alert.alert('✅ تمت الطباعة', 'تمت طباعة التذكرة بنجاح');
      onClose();
    } catch (err) {
      console.error('Print Error:', err);
      Alert.alert('❌ خطأ في الطباعة', err.message || 'تعذر الاتصال بالطابعة');
    } finally {
      setPrinting(false);
    }
  };

  const printToSaved = () => {
    if (savedId) printTo(savedId);
  };

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>طباعة التذكرة</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeText}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* Ticket info */}
        <View style={styles.ticketInfo}>
          <Text style={styles.serial}>{ticket.serialNumber || '—'}</Text>
          <Text style={styles.client}>{ticket.clientName || 'Guest'}</Text>
        </View>

        {/* Language Selection */}
        <View style={styles.langSection}>
          <Text style={styles.langTitle}>لغة الطباعة (Print Language):</Text>
          <View style={styles.langGrid}>
            {LANGUAGES.map((lang) => (
              <TouchableOpacity
                key={lang.id}
                style={[styles.langBtn, selectedLang === lang.id && styles.langBtnActive]}
                onPress={() => setSelectedLang(lang.id)}
                disabled={printing}
              >
                <Text style={[styles.langBtnText, selectedLang === lang.id && styles.langBtnTextActive]}>
                  {lang.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Quick print if saved printer */}
        {savedId && (
          <TouchableOpacity
            style={[styles.quickPrintBtn, printing && styles.disabled]}
            onPress={printToSaved}
            disabled={printing}
          >
            {printing
              ? <ActivityIndicator color={colors.textInverse} />
              : <Text style={styles.quickPrintText}>🖨️ طباعة بالطابعة المحفوظة</Text>
            }
          </TouchableOpacity>
        )}

        {/* Scan button */}
        <TouchableOpacity
          style={[styles.scanBtn, scanning && styles.disabled]}
          onPress={startScan}
          disabled={scanning}
        >
          <Text style={styles.scanBtnText}>
            {scanning ? '🔍 جاري البحث...' : '🔵 بحث عن طابعات Bluetooth'}
          </Text>
          {scanning && <ActivityIndicator color={colors.primary} style={{ marginLeft: 8 }} />}
        </TouchableOpacity>

        {/* Device list */}
        <FlatList
          data={devices}
          keyExtractor={(d) => d.id}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.deviceItem, savedId === item.id && styles.deviceItemSaved]}
              onPress={() => printTo(item.id)}
              disabled={printing}
            >
              <Text style={styles.deviceName}>🖨️ {item.name}</Text>
              {savedId === item.id && <Text style={styles.savedTag}>محفوظة</Text>}
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            scanning ? (
              <View style={styles.scanningState}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={styles.scanningText}>جاري البحث عن الأجهزة القريبة...</Text>
              </View>
            ) : scanDone ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>📡</Text>
                <Text style={styles.emptyTitle}>لم يتم العثور على أجهزة</Text>
                <Text style={styles.emptyHint}>تأكد من تشغيل الطابعة وأنها في نطاق البلوتوث، ثم اضغط بحث مجدداً</Text>
              </View>
            ) : (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>🔵</Text>
                <Text style={styles.emptyTitle}>لا توجد طابعات</Text>
                <Text style={styles.emptyHint}>اضغط "بحث" للعثور على الطابعات القريبة</Text>
              </View>
            )
          }
        />

        {/* Clear saved printer */}
        {savedId && (
          <TouchableOpacity
            onPress={async () => { await blePrinter.clearSavedPrinter(); setSavedId(null); }}
            style={styles.clearBtn}
          >
            <Text style={styles.clearText}>حذف الطابعة المحفوظة</Text>
          </TouchableOpacity>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, padding: spacing.xl },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: spacing['2xl'],
  },
  title: { fontSize: typography.xl, fontWeight: '800', color: colors.textPrimary },
  closeBtn: { padding: spacing.sm },
  closeText: { fontSize: typography.xl, color: colors.textMuted },
  ticketInfo: {
    backgroundColor: colors.surface, borderRadius: radius.lg,
    padding: spacing.lg, marginBottom: spacing.lg, ...shadows.sm,
    alignItems: 'center',
  },
  serial: { fontSize: typography.lg, fontWeight: '700', color: colors.primary },
  client: { fontSize: typography.base, color: colors.textSecondary, marginTop: 4 },
  langSection: { marginBottom: spacing.lg },
  langTitle: { fontSize: typography.sm, fontWeight: '700', color: colors.textPrimary, marginBottom: spacing.sm, textAlign: 'left' },
  langGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  langBtn: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: radius.sm, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  langBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  langBtnText: { fontSize: typography.xs, fontWeight: '600', color: colors.textSecondary },
  langBtnTextActive: { color: colors.textInverse },
  quickPrintBtn: {
    backgroundColor: colors.accent, borderRadius: radius.md,
    padding: spacing.lg, alignItems: 'center', marginBottom: spacing.md,
  },
  quickPrintText: { color: colors.textInverse, fontWeight: '700', fontSize: typography.base },
  scanBtn: {
    backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 2,
    borderColor: colors.primary, padding: spacing.md,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    marginBottom: spacing.md,
  },
  scanBtnText: { color: colors.primary, fontWeight: '700', fontSize: typography.base },
  deviceItem: {
    backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.lg,
    marginBottom: spacing.sm, flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', ...shadows.sm,
  },
  deviceItemSaved: { borderWidth: 2, borderColor: colors.accent },
  deviceName: { fontSize: typography.base, fontWeight: '600', color: colors.textPrimary },
  savedTag: { fontSize: typography.xs, color: colors.accent, fontWeight: '700' },
  emptyState: {
    alignItems: 'center',
    paddingVertical: spacing['2xl'],
    paddingHorizontal: spacing.xl,
  },
  emptyIcon: { fontSize: 40, marginBottom: spacing.md },
  emptyTitle: {
    fontSize: typography.base,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  emptyHint: {
    fontSize: typography.sm,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  scanningState: {
    alignItems: 'center',
    paddingVertical: spacing['2xl'],
  },
  scanningText: {
    marginTop: spacing.md,
    fontSize: typography.sm,
    color: colors.textMuted,
    textAlign: 'center',
  },
  disabled: { opacity: 0.5 },
  clearBtn: { padding: spacing.md, alignItems: 'center', marginTop: spacing.md },
  clearText: { color: colors.danger, fontSize: typography.sm },
});
