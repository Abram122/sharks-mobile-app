import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, Modal,
  ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator
} from 'react-native';
import { CheckCircle2, AlertCircle, XCircle, Check } from 'lucide-react-native';
import { radius, spacing } from '../theme/tokens';

export function CompletionModal({ task, THEME, styles, onClose, onConfirm }) {
  const ti = task?.ticketInfo || {};
  const [cash, setCash] = useState(String(ti.rest || 0));
  const [notes, setNotes] = useState('');
  const [unlockGallery, setUnlockGallery] = useState(!(ti.rest > 0));

  if (!task) return null;

  return (
    <Modal visible={!!task} transparent animationType="fade">
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.modalContent, { maxHeight: '90%' }]}>
          <View style={[styles.modalHeader, { borderBottomColor: THEME.border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <CheckCircle2 size={20} color="#10B981" />
              <Text style={[styles.modalTitle, { color: THEME.text }]}>إتمام التوصيل</Text>
            </View>
            <Text style={{ fontSize: 13, color: THEME.textMuted, marginTop: 2 }}>
              {ti.hotel} — #{ti.roomNumber}
            </Text>
          </View>

          <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
            {ti.rest > 0 && (
              <View style={styles.collectBlock}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <Text style={{ fontWeight: '700', color: '#EF4444', fontSize: 14 }}>Rest / المبلغ المتبقي</Text>
                  <Text style={{ fontSize: 22, fontWeight: '900', color: '#EF4444' }}>{ti.rest} {ti.currency}</Text>
                </View>
                <Text style={styles.fieldLabel}>المبلغ المستلم نقداً</Text>
                <View style={[styles.inputWrapper, { marginTop: 4 }]}>
                  <TextInput
                    style={styles.input}
                    value={cash}
                    onChangeText={(val) => {
                      setCash(val);
                      const numVal = Number(val) || 0;
                      if (numVal >= (ti.rest || 0)) {
                        setUnlockGallery(true);
                      } else {
                        setUnlockGallery(false);
                      }
                    }}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={THEME.textMuted}
                  />
                </View>
              </View>
            )}

            <View>
              <Text style={styles.fieldLabel}>ملاحظات (اختياري)</Text>
              <View style={[styles.inputWrapper, { height: 90, alignItems: 'flex-start', paddingVertical: 10, marginTop: 4 }]}>
                <TextInput
                  style={[styles.input, { height: '100%', textAlignVertical: 'top' }]}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="أي ملاحظات حول التوصيل..."
                  placeholderTextColor={THEME.textMuted}
                  multiline
                />
              </View>
            </View>

            <TouchableOpacity
              style={[styles.galleryRow, { backgroundColor: unlockGallery ? 'rgba(16,185,129,0.08)' : THEME.bg, borderColor: unlockGallery ? 'rgba(16,185,129,0.3)' : THEME.border }]}
              onPress={() => setUnlockGallery(p => !p)}
              activeOpacity={0.7}
            >
              <View style={[styles.checkbox, { borderColor: unlockGallery ? '#10B981' : THEME.border, backgroundColor: unlockGallery ? '#10B981' : 'transparent' }]}>
                {unlockGallery && <Check size={13} color="#FFF" />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: THEME.text }}>فتح صلاحية المعرض</Text>
                <Text style={{ fontSize: 12, color: THEME.textMuted, marginTop: 2 }}>قم بالتحديد للسماح للعميل بمشاهدة صوره عبر الإنترنت.</Text>
              </View>
            </TouchableOpacity>
          </ScrollView>

          <View style={[styles.btnRow, { borderTopColor: THEME.border }]}>
            <TouchableOpacity style={[styles.cancelBtn, { borderColor: THEME.border }]} onPress={onClose}>
              <Text style={{ color: THEME.text, fontWeight: '700', fontSize: 14 }}>إلغاء</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.confirmBtn]}
              onPress={() => onConfirm(task._id, {
                cashCollected: Number(cash),
                deliveryNotes: notes,
                unlockGallery
              })}
            >
              <Check size={16} color="#FFF" />
              <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 14 }}>تأكيد التوصيل</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function GalleryModal({ task, THEME, styles, onClose, onToggle, loading }) {
  if (!task || !task.ticket?.gallery) return null;
  const isLocked = !task.ticket.gallery.accessEnabled;

  return (
    <Modal visible={!!task} transparent animationType="fade">
      <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.modalContent, { maxHeight: '90%' }]}>
          <View style={[styles.modalHeader, { borderBottomColor: THEME.border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <AlertCircle size={20} color="#3B82F6" />
              <Text style={[styles.modalTitle, { color: THEME.text }]}>إدارة المعرض</Text>
            </View>
            <Text style={{ fontSize: 13, color: THEME.textMuted, marginTop: 2 }}>
              {task.ticketInfo?.serialNumber} — {task.ticketInfo?.clientName || 'عميل'}
            </Text>
          </View>

          <View style={{ padding: 20, gap: 16 }}>
            <View style={{ backgroundColor: THEME.bg, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: THEME.border, alignItems: 'center', gap: 12 }}>
              <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: isLocked ? 'rgba(239,68,68,0.1)' : 'rgba(16,185,129,0.1)', alignItems: 'center', justifyContent: 'center' }}>
                {isLocked ? <AlertCircle size={24} color="#EF4444" /> : <CheckCircle2 size={24} color="#10B981" />}
              </View>
              <Text style={{ fontSize: 18, fontWeight: '800', color: THEME.text }}>
                {isLocked ? 'المعرض مغلق' : 'المعرض مفتوح'}
              </Text>
              <Text style={{ textAlign: 'center', color: THEME.textMuted, fontSize: 13 }}>
                {isLocked 
                  ? 'لا يمكن للعميل تصفح أو تحميل صوره. قم بفتح المعرض بمجرد استلام المبلغ.' 
                  : 'يمكن للعميل حالياً تصفح وتحميل صوره بكل سهولة.'}
              </Text>
            </View>
          </View>

          <View style={[styles.btnRow, { borderTopColor: THEME.border }]}>
            <TouchableOpacity style={[styles.cancelBtn, { borderColor: THEME.border }]} onPress={onClose} disabled={loading}>
              <Text style={{ color: THEME.text, fontWeight: '700', fontSize: 14 }}>إغلاق</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.confirmBtn, { backgroundColor: isLocked ? '#10B981' : '#EF4444', borderColor: isLocked ? '#10B981' : '#EF4444' }]}
              onPress={() => onToggle(task.ticket.gallery._id, task.ticket.gallery.accessEnabled)}
              disabled={loading}
            >
              {loading ? <ActivityIndicator color="#FFF" size="small" /> : (
                <>
                  {isLocked ? <Check size={16} color="#FFF" /> : <XCircle size={16} color="#FFF" />}
                  <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 14 }}>
                    {isLocked ? 'فتح المعرض' : 'إغلاق المعرض'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
