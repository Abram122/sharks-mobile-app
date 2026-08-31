import React, { useState, useEffect, useMemo } from 'react';
import {
  View, Text, StyleSheet, Modal, TouchableOpacity,
  ScrollView, useWindowDimensions, TouchableWithoutFeedback
} from 'react-native';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, Check, X, Sparkles } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { radius, typography, spacing, shadows } from '../theme/tokens';
import { formatLocalDate, formatLocalTime, parseTripDateTime } from '../utils/dateTimeUtils';

const AR_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

const AR_DAYS = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

const COMMON_TIMES = [
  { label: '09:00 ص', value: '09:00' },
  { label: '09:30 ص', value: '09:30' },
  { label: '10:00 ص', value: '10:00' },
  { label: '10:30 ص', value: '10:30' },
  { label: '11:00 ص', value: '11:00' },
  { label: '12:00 م', value: '12:00' },
  { label: '01:00 م', value: '13:00' },
  { label: '02:00 م', value: '14:00' },
  { label: '03:00 م', value: '15:00' },
  { label: '04:00 م', value: '16:00' },
  { label: '05:00 م', value: '17:00' },
  { label: '05:30 م', value: '17:30' },
];

/**
 * Pure JavaScript Native-styled Date and Time Picker Modal
 * Immune to missing native binary bridges, 100% compatible with EAS OTA Updates.
 */
export default function CustomDateTimePickerModal({
  visible,
  mode = 'date', // 'date' | 'time'
  value, // String 'YYYY-MM-DD' for date, or 'HH:mm' for time, or Date object
  onConfirm,
  onCancel,
  title
}) {
  const { THEME } = useTheme();
  const { width } = useWindowDimensions();
  const isTablet = width >= 600;

  // ── Date State ─────────────────────────────────────────────────────────────
  const [viewDate, setViewDate] = useState(() => {
    if (value && typeof value === 'string' && value.includes('-')) {
      const [y, m] = value.split('-').map(Number);
      return new Date(y, (m || 1) - 1, 1);
    }
    return new Date();
  });

  const [selectedDateStr, setSelectedDateStr] = useState(() => {
    if (value && typeof value === 'string' && value.includes('-')) return value;
    if (value instanceof Date) return formatLocalDate(value);
    return formatLocalDate(new Date());
  });

  // ── Time State ─────────────────────────────────────────────────────────────
  const [selectedHour, setSelectedHour] = useState(() => {
    if (value && typeof value === 'string' && value.includes(':')) {
      return value.split(':')[0].padStart(2, '0');
    }
    return '09';
  });

  const [selectedMinute, setSelectedMinute] = useState(() => {
    if (value && typeof value === 'string' && value.includes(':')) {
      return value.split(':')[1].padStart(2, '0');
    }
    return '00';
  });

  // Sync state whenever modal opens or value changes
  useEffect(() => {
    if (visible) {
      if (mode === 'date') {
        const dStr = typeof value === 'string' && value.includes('-')
          ? value
          : (value instanceof Date ? formatLocalDate(value) : formatLocalDate(new Date()));
        setSelectedDateStr(dStr);
        const [y, m] = dStr.split('-').map(Number);
        setViewDate(new Date(y, (m || 1) - 1, 1));
      } else {
        const tStr = typeof value === 'string' && value.includes(':') ? value : '09:00';
        const [h, m] = tStr.split(':');
        setSelectedHour(h.padStart(2, '0'));
        setSelectedMinute(m ? m.padStart(2, '0') : '00');
      }
    }
  }, [visible, mode, value]);

  // Calendar Grid Builder
  const calendarDays = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();

    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    const prevMonthDays = new Date(year, month, 0).getDate();

    const days = [];

    // Previous month padding
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      days.push({
        day: prevMonthDays - i,
        isCurrentMonth: false,
        dateStr: ''
      });
    }

    // Current month days
    for (let d = 1; d <= totalDays; d++) {
      const dStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      days.push({
        day: d,
        isCurrentMonth: true,
        dateStr: dStr
      });
    }

    // Next month padding to fill complete weeks
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      days.push({
        day: i,
        isCurrentMonth: false,
        dateStr: ''
      });
    }

    return days;
  }, [viewDate]);

  const handlePrevMonth = () => {
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1));
  };

  const handleQuickPreset = (offsetDays) => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const dStr = formatLocalDate(d);
    setSelectedDateStr(dStr);
    setViewDate(new Date(d.getFullYear(), d.getMonth(), 1));
  };

  const handleConfirm = () => {
    if (mode === 'date') {
      onConfirm?.(selectedDateStr);
    } else {
      onConfirm?.(`${selectedHour}:${selectedMinute}`);
    }
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade">
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={onCancel}
      >
        <TouchableWithoutFeedback>
          <View style={[styles.modalCard, { backgroundColor: THEME.surface, borderColor: THEME.border, maxWidth: isTablet ? 480 : width - 32 }]}>
            {/* Modal Header */}
            <View style={[styles.header, { borderBottomColor: THEME.border }]}>
              <View style={styles.headerTitleRow}>
                {mode === 'date' ? (
                  <CalendarIcon size={20} color={THEME.primary} />
                ) : (
                  <Clock size={20} color={THEME.primary} />
                )}
                <Text style={[styles.headerTitle, { color: THEME.text }]}>
                  {title || (mode === 'date' ? 'اختر تاريخ الرحلة' : 'اختر وقت التحرك')}
                </Text>
              </View>
              <TouchableOpacity onPress={onCancel} style={styles.closeBtn}>
                <X size={20} color={THEME.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Content Body */}
            {mode === 'date' ? (
              <View style={styles.body}>
                {/* Quick Date Presets */}
                <View style={styles.presetsRow}>
                  <TouchableOpacity
                    style={[styles.presetChip, { backgroundColor: THEME.primary + '15', borderColor: THEME.primary }]}
                    onPress={() => handleQuickPreset(0)}
                  >
                    <Text style={[styles.presetChipText, { color: THEME.primary }]}>اليوم</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.presetChip, { backgroundColor: THEME.surface, borderColor: THEME.border }]}
                    onPress={() => handleQuickPreset(1)}
                  >
                    <Text style={[styles.presetChipText, { color: THEME.text }]}>غداً</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.presetChip, { backgroundColor: THEME.surface, borderColor: THEME.border }]}
                    onPress={() => handleQuickPreset(2)}
                  >
                    <Text style={[styles.presetChipText, { color: THEME.text }]}>بعد غد</Text>
                  </TouchableOpacity>
                </View>

                {/* Month & Year Navigation */}
                <View style={[styles.monthNavRow, { borderBottomColor: THEME.border }]}>
                  <TouchableOpacity onPress={handlePrevMonth} style={[styles.navBtn, { borderColor: THEME.border }]}>
                    <ChevronRight size={20} color={THEME.text} />
                  </TouchableOpacity>
                  <Text style={[styles.monthTitle, { color: THEME.text }]}>
                    {AR_MONTHS[viewDate.getMonth()]} {viewDate.getFullYear()}
                  </Text>
                  <TouchableOpacity onPress={handleNextMonth} style={[styles.navBtn, { borderColor: THEME.border }]}>
                    <ChevronLeft size={20} color={THEME.text} />
                  </TouchableOpacity>
                </View>

                {/* Days of Week Header */}
                <View style={styles.weekHeaderRow}>
                  {AR_DAYS.map((dName, i) => (
                    <Text key={i} style={[styles.weekDayText, { color: THEME.textMuted }]}>
                      {dName}
                    </Text>
                  ))}
                </View>

                {/* Calendar Days Grid */}
                <View style={styles.daysGrid}>
                  {calendarDays.map((item, idx) => {
                    const isSelected = item.isCurrentMonth && item.dateStr === selectedDateStr;
                    const isToday = item.isCurrentMonth && item.dateStr === formatLocalDate(new Date());

                    if (!item.isCurrentMonth) {
                      return (
                        <View key={idx} style={styles.dayCell}>
                          <Text style={[styles.dayText, { color: THEME.textMuted + '40' }]}>{item.day}</Text>
                        </View>
                      );
                    }

                    return (
                      <TouchableOpacity
                        key={idx}
                        style={[
                          styles.dayCell,
                          isSelected && { backgroundColor: THEME.primary, borderRadius: radius.full },
                          !isSelected && isToday && { borderWidth: 1, borderColor: THEME.primary, borderRadius: radius.full }
                        ]}
                        onPress={() => setSelectedDateStr(item.dateStr)}
                      >
                        <Text
                          style={[
                            styles.dayText,
                            { color: isSelected ? '#ffffff' : (isToday ? THEME.primary : THEME.text) },
                            (isSelected || isToday) && { fontWeight: '800' }
                          ]}
                        >
                          {item.day}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Selected Date Summary Indicator */}
                <View style={[styles.summaryBox, { backgroundColor: THEME.primary + '0f', borderColor: THEME.primary + '30' }]}>
                  <Text style={[styles.summaryText, { color: THEME.textMuted }]}>التاريخ المحدد:</Text>
                  <Text style={[styles.summaryValue, { color: THEME.primary }]}>{selectedDateStr}</Text>
                </View>
              </View>
            ) : (
              <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 10 }}>
                {/* Common Presets */}
                <Text style={[styles.sectionLabel, { color: THEME.textMuted }]}>أوقات الرحلات الشائعة:</Text>
                <View style={styles.commonTimesGrid}>
                  {COMMON_TIMES.map((item) => {
                    const isSelected = `${selectedHour}:${selectedMinute}` === item.value;
                    return (
                      <TouchableOpacity
                        key={item.value}
                        style={[
                          styles.commonTimeChip,
                          {
                            backgroundColor: isSelected ? THEME.primary : THEME.surface,
                            borderColor: isSelected ? THEME.primary : THEME.border
                          }
                        ]}
                        onPress={() => {
                          const [h, m] = item.value.split(':');
                          setSelectedHour(h);
                          setSelectedMinute(m);
                        }}
                      >
                        <Text
                          style={[
                            styles.commonTimeText,
                            { color: isSelected ? '#ffffff' : THEME.text },
                            isSelected && { fontWeight: '800' }
                          ]}
                        >
                          {item.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Manual Hour Selection */}
                <Text style={[styles.sectionLabel, { color: THEME.textMuted, marginTop: 14 }]}>الساعة (24h):</Text>
                <View style={styles.timeGrid}>
                  {Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map((h) => {
                    const isSelected = selectedHour === h;
                    return (
                      <TouchableOpacity
                        key={h}
                        style={[
                          styles.timeBtn,
                          {
                            backgroundColor: isSelected ? THEME.primary : THEME.surface,
                            borderColor: isSelected ? THEME.primary : THEME.border
                          }
                        ]}
                        onPress={() => setSelectedHour(h)}
                      >
                        <Text
                          style={[
                            styles.timeBtnText,
                            { color: isSelected ? '#ffffff' : THEME.text },
                            isSelected && { fontWeight: '800' }
                          ]}
                        >
                          {h}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Minute Selection */}
                <Text style={[styles.sectionLabel, { color: THEME.textMuted, marginTop: 14 }]}>الدقيقة:</Text>
                <View style={styles.timeGrid}>
                  {['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'].map((m) => {
                    const isSelected = selectedMinute === m;
                    return (
                      <TouchableOpacity
                        key={m}
                        style={[
                          styles.minuteBtn,
                          {
                            backgroundColor: isSelected ? THEME.primary : THEME.surface,
                            borderColor: isSelected ? THEME.primary : THEME.border
                          }
                        ]}
                        onPress={() => setSelectedMinute(m)}
                      >
                        <Text
                          style={[
                            styles.timeBtnText,
                            { color: isSelected ? '#ffffff' : THEME.text },
                            isSelected && { fontWeight: '800' }
                          ]}
                        >
                          :{m}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Selected Time Summary Indicator */}
                <View style={[styles.summaryBox, { backgroundColor: THEME.primary + '0f', borderColor: THEME.primary + '30', marginTop: 16 }]}>
                  <Text style={[styles.summaryText, { color: THEME.textMuted }]}>الوقت المحدد:</Text>
                  <Text style={[styles.summaryValue, { color: THEME.primary }]}>{selectedHour}:{selectedMinute}</Text>
                </View>
              </ScrollView>
            )}

            {/* Modal Actions */}
            <View style={[styles.footer, { borderTopColor: THEME.border }]}>
              <TouchableOpacity
                style={[styles.cancelBtn, { borderColor: THEME.border, backgroundColor: THEME.surface }]}
                onPress={onCancel}
              >
                <Text style={[styles.cancelBtnText, { color: THEME.text }]}>إلغاء</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.confirmBtn, { backgroundColor: THEME.primary }]}
                onPress={handleConfirm}
              >
                <Check size={18} color="#ffffff" />
                <Text style={styles.confirmBtnText}>تأكيد الاختيار</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableWithoutFeedback>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.md,
  },
  modalCard: {
    width: '100%',
    borderRadius: radius.xl,
    borderWidth: 1,
    overflow: 'hidden',
    ...shadows.lg,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: typography.base,
    fontWeight: '800',
  },
  closeBtn: {
    padding: 4,
  },
  body: {
    padding: spacing.md,
  },
  presetsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
    justifyContent: 'center',
  },
  presetChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  monthNavRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 10,
    marginBottom: 8,
    borderBottomWidth: 1,
  },
  monthTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  navBtn: {
    padding: 6,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  weekHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 6,
  },
  weekDayText: {
    width: 38,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
  },
  dayCell: {
    width: 38,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 2,
  },
  dayText: {
    fontSize: 13,
    fontWeight: '600',
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'right',
  },
  commonTimesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'center',
  },
  commonTimeChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1,
    minWidth: 72,
    alignItems: 'center',
  },
  commonTimeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  timeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'center',
  },
  timeBtn: {
    width: 44,
    height: 36,
    borderRadius: radius.md,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  minuteBtn: {
    width: 50,
    height: 36,
    borderRadius: radius.md,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timeBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  summaryBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1,
    marginTop: 10,
  },
  summaryText: {
    fontSize: 12,
    fontWeight: '600',
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '800',
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    padding: spacing.md,
    borderTopWidth: 1,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  confirmBtn: {
    flex: 1.5,
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 11,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
});
