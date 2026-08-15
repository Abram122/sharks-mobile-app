import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useTheme } from '../src/context/ThemeContext';
import { radius, typography, shadows, spacing } from '../src/theme/tokens';
import { Printer, Search, Settings, Eye } from 'lucide-react-native';
import { printerService, reshapeArabic, cp864Map } from '../src/services/blePrinter';

export default function PrinterTest() {
  const { THEME } = useTheme();
  const styles = createStyles(THEME);
  const router = useRouter();
  const [text, setText] = useState('صالح لمدة 30 يوم');
  const [devices, setDevices] = useState([]);
  const [scanning, setScanning] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [simulated, setSimulated] = useState('');

  const simulatePrint = () => {
    try {
      const buffer = reshapeArabic(text);
      const reverseMap = {};
      Object.keys(cp864Map).forEach(unicode => {
        reverseMap[cp864Map[unicode]] = String.fromCharCode(parseInt(unicode, 10));
      });
      reverseMap[172] = '،';

      let output = '';
      for (let i = 0; i < buffer.length; i++) {
        const byte = buffer[i];
        if (reverseMap[byte]) {
          output += reverseMap[byte];
        } else {
          output += String.fromCharCode(byte);
        }
      }
      setSimulated(output);
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  };

  const scan = async () => {
    setScanning(true);
    setDevices([]);
    try {
      const foundMap = new Map();
      await printerService.scanAndPick((dev) => {
        if (!foundMap.has(dev.id)) {
          foundMap.set(dev.id, dev);
          setDevices(Array.from(foundMap.values()));
        }
      });
      if (foundMap.size === 0) {
        Alert.alert('No devices', 'No Bluetooth printers found. Make sure Bluetooth is on and location permissions are granted.');
      }
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setScanning(false);
    }
  };

  const print = async (device) => {
    if (!text.trim()) {
      Alert.alert('Error', 'Please enter some text to print.');
      return;
    }

    setPrinting(true);
    try {
      await printerService.connectDevice(device.id);
      await printerService.printArabicText(text);
      Alert.alert('Success', 'Text sent to printer successfully!');
    } catch (err) {
      Alert.alert('Print Error', err.message);
    } finally {
      setPrinting(false);
    }
  };

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          headerTitle: 'اختبار الطباعة (Printer Test)',
          headerStyle: { backgroundColor: THEME.surface },
          headerTintColor: THEME.text,
          headerShadowVisible: false,
        }}
      />
      <ScrollView contentContainerStyle={{ padding: spacing.xl }}>
        <Text style={styles.label}>أدخل النص العربي لاختباره:</Text>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          multiline
          textAlign="right"
          placeholder="اكتب شيئاً للطباعة..."
          placeholderTextColor={THEME.textMuted}
        />

        <View style={{ flexDirection: 'row', gap: spacing.md, marginBottom: spacing.xl }}>
          <TouchableOpacity style={[styles.scanBtn, { flex: 1, backgroundColor: THEME.success }]} onPress={simulatePrint}>
            <Eye color="#fff" size={20} />
            <Text style={styles.scanText}>محاكاة الطباعة</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.scanBtn, { flex: 1 }]} onPress={scan} disabled={scanning || printing}>
            {scanning ? <ActivityIndicator color="#fff" /> : <Search color="#fff" size={20} />}
            <Text style={styles.scanText}>{scanning ? 'جاري البحث...' : 'البحث عن طابعات'}</Text>
          </TouchableOpacity>
        </View>

        {simulated ? (
          <View style={styles.simulationBox}>
            <Text style={styles.simulationTitle}>نتيجة المحاكاة (كيف ستبدو على الورق):</Text>
            <Text style={[styles.simulationText, { textAlign: 'left' }]}>{simulated}</Text>
            <Text style={styles.simulationHelper}>* يتم عرض النص من اليسار إلى اليمين كما تطبعه الطابعة.</Text>
          </View>
        ) : null}

        <Text style={[styles.label, { marginTop: spacing.xl }]}>الطابعات المتاحة:</Text>
        {devices.length === 0 && !scanning && (
          <View style={styles.emptyCard}>
            <Settings color={THEME.textMuted} size={32} />
            <Text style={styles.emptyText}>لم يتم العثور على طابعات. اضغط على "البحث"</Text>
          </View>
        )}

        {devices.map((device, idx) => (
          <TouchableOpacity key={idx} style={styles.deviceCard} onPress={() => print(device)} disabled={printing}>
            <View style={styles.deviceLeft}>
              <Printer color={THEME.primary} size={24} />
              <View>
                <Text style={styles.deviceName}>{device.name || 'Unknown Printer'}</Text>
                <Text style={styles.deviceId}>{device.id}</Text>
              </View>
            </View>
            {printing ? (
              <ActivityIndicator color={THEME.primary} />
            ) : (
              <View style={styles.printBadge}>
                <Text style={styles.printBadgeText}>طباعة Test</Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const createStyles = (THEME) => StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  label: { fontSize: typography.lg, fontWeight: '700', color: THEME.text, marginBottom: spacing.md, textAlign: 'right' },
  input: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: radius.md,
    padding: spacing.lg,
    fontSize: typography.lg,
    color: THEME.text,
    minHeight: 120,
    textAlignVertical: 'top',
    marginBottom: spacing.xl,
    ...shadows.sm,
  },
  scanBtn: {
    backgroundColor: THEME.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: spacing.lg,
    borderRadius: radius.md,
    ...shadows.md,
  },
  scanText: { color: '#fff', fontSize: typography.lg, fontWeight: '700' },
  emptyCard: {
    backgroundColor: THEME.surface,
    padding: spacing.xl,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    borderStyle: 'dashed',
  },
  emptyText: { color: THEME.textMuted, fontSize: typography.base },
  deviceCard: {
    backgroundColor: THEME.surface,
    padding: spacing.lg,
    borderRadius: radius.md,
    marginBottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: THEME.border,
    ...shadows.sm,
  },
  deviceLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  deviceName: { fontSize: typography.base, fontWeight: '700', color: THEME.text },
  deviceId: { fontSize: typography.xs, color: THEME.textMuted },
  printBadge: {
    backgroundColor: THEME.primary + '20',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  printBadgeText: { color: THEME.primary, fontWeight: '700', fontSize: typography.sm },
  simulationBox: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  simulationTitle: { fontSize: typography.sm, fontWeight: '700', color: THEME.textMuted, marginBottom: spacing.sm, textAlign: 'right' },
  simulationText: { fontSize: typography.xl, fontWeight: '800', color: THEME.primary, letterSpacing: 2 },
  simulationHelper: { fontSize: 10, color: THEME.textMuted, marginTop: spacing.sm, textAlign: 'right' },
});
