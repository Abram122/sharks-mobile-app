import { useState, useMemo } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, Modal, Image, Alert,
  ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator
} from 'react-native';
import { CheckCircle2, AlertCircle, XCircle, Check, Camera, ImagePlus } from 'lucide-react-native';
import { radius, spacing } from '../theme/tokens';

const MAX_DELIVERY_PHOTOS = 5;

function getImagePicker() {
  try {
    return require('expo-image-picker');
  } catch {
    Alert.alert('تحديث التطبيق مطلوب', 'يرجى تثبيت النسخة الجديدة من التطبيق (APK v4.0.0) لتفعيل الكاميرا وإرفاق صور التسليم.');
    return null;
  }
}

function checkHasPhysicalItems(task) {
  const ticket = (task?.ticket && typeof task.ticket === 'object') ? task.ticket : {};
  const ti = { ...(task?.ticketInfo || {}), ...ticket };
  const dm = ti.deliveryMethods || {};
  return Boolean(
    ti.photoBook || dm.photoBook?.enabled || (dm.photoBook?.quantity || 0) > 0 ||
    ti.bigFrame || dm.bigFrame?.enabled || (dm.bigFrame?.quantity || 0) > 0 ||
    ti.smallFrame || dm.smallFrame?.enabled || (dm.smallFrame?.quantity || 0) > 0 ||
    dm.mug?.enabled || (dm.mug?.quantity || 0) > 0 ||
    dm.print?.enabled || (dm.print?.quantity || 0) > 0 ||
    dm.usb?.enabled || (dm.usb?.quantity || 0) > 0 ||
    dm.cd?.enabled || (dm.cd?.quantity || 0) > 0
  );
}

export function CompletionModal({ task, THEME, styles, onClose, onConfirm, submitting = false }) {
  const ti = task?.ticketInfo || {};
  const [cash, setCash] = useState(String(ti.rest || 0));
  const [notes, setNotes] = useState('');
  const [unlockGallery, setUnlockGallery] = useState(!(ti.rest > 0));
  const [photos, setPhotos] = useState([]);

  const hasPhysicalItems = useMemo(() => checkHasPhysicalItems(task), [task]);
  const isConfirmBlocked = submitting || (hasPhysicalItems && photos.length === 0);

  if (!task) return null;

  const handleTakePhoto = async () => {
    if (photos.length >= MAX_DELIVERY_PHOTOS) {
      Alert.alert('الحد الأقصى للصور', `يمكنك إرفاق بحد أقصى ${MAX_DELIVERY_PHOTOS} صور للتسليم.`);
      return;
    }
    const ImagePicker = getImagePicker();
    if (!ImagePicker) return;
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('صلاحية الكاميرا مطلوبة', 'يرجى السماح للتطبيق باستخدام الكاميرا لالتقاط صور التسليم.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.75,
      });
      if (!result.canceled && Array.isArray(result.assets) && result.assets.length > 0) {
        setPhotos(prev => [...prev, ...result.assets].slice(0, MAX_DELIVERY_PHOTOS));
      }
    } catch (err) {
      Alert.alert('خطأ في الكاميرا', err?.message || 'تعذر فتح الكاميرا');
    }
  };

  const handlePickFromGallery = async () => {
    const remaining = MAX_DELIVERY_PHOTOS - photos.length;
    if (remaining <= 0) {
      Alert.alert('الحد الأقصى للصور', `يمكنك إرفاق بحد أقصى ${MAX_DELIVERY_PHOTOS} صور للتسليم.`);
      return;
    }
    const ImagePicker = getImagePicker();
    if (!ImagePicker) return;
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('صلاحية الصور مطلوبة', 'يرجى السماح للتطبيق بالوصول إلى معرض الصور.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: remaining,
        quality: 0.75,
      });
      if (!result.canceled && Array.isArray(result.assets) && result.assets.length > 0) {
        setPhotos(prev => [...prev, ...result.assets].slice(0, MAX_DELIVERY_PHOTOS));
      }
    } catch (err) {
      Alert.alert('خطأ في المعرض', err?.message || 'تعذر فتح معرض الصور');
    }
  };

  const removePhoto = (indexToRemove) => {
    setPhotos(prev => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleConfirmPress = () => {
    if (hasPhysicalItems && photos.length === 0) {
      Alert.alert('صورة التسليم مطلوبة', 'هذه التذكرة تحتوي على منتجات مادية (برواز / ألبوم / فلاشة...). يرجى التقاط صورة واحدة على الأقل للمنتجات المسلمة قبل التأكيد.');
      return;
    }
    onConfirm(task._id, {
      cashCollected: Number(cash),
      deliveryNotes: notes,
      unlockGallery,
      photos,
    });
  };

  return (
    <Modal visible={!!task} transparent animationType="fade">
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.modalContent, { maxHeight: '92%' }]}>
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
                    editable={!submitting}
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

            {/* ── Proof of Delivery Photos Section ── */}
            <View style={{
              backgroundColor: THEME.bg,
              borderRadius: 14,
              padding: 14,
              borderWidth: 1,
              borderColor: hasPhysicalItems && photos.length === 0 ? 'rgba(239,68,68,0.45)' : THEME.border,
              gap: 10,
            }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Camera size={16} color={THEME.primary || '#10B981'} />
                  <Text style={{ fontSize: 13, fontWeight: '800', color: THEME.text }}>
                    صور المنتجات المسلمة ({photos.length}/{MAX_DELIVERY_PHOTOS})
                  </Text>
                </View>
                <View style={{
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  borderRadius: 99,
                  backgroundColor: hasPhysicalItems ? 'rgba(239,68,68,0.12)' : 'rgba(107,114,128,0.14)',
                }}>
                  <Text style={{
                    fontSize: 10,
                    fontWeight: '800',
                    color: hasPhysicalItems ? '#EF4444' : THEME.textMuted,
                  }}>
                    {hasPhysicalItems ? 'مطلوب' : 'اختياري'}
                  </Text>
                </View>
              </View>

              <Text style={{ fontSize: 11, color: THEME.textMuted, lineHeight: 16 }}>
                سيتم رفع هذه الصور مباشرة في قسم خاص بمعرض العميل لتوثيق التسليم.
              </Text>

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  onPress={handleTakePhoto}
                  disabled={submitting || photos.length >= MAX_DELIVERY_PHOTOS}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    paddingVertical: 10,
                    borderRadius: 10,
                    backgroundColor: '#10B981',
                    opacity: submitting || photos.length >= MAX_DELIVERY_PHOTOS ? 0.5 : 1,
                  }}
                >
                  <Camera size={15} color="#FFF" />
                  <Text style={{ color: '#FFF', fontSize: 12, fontWeight: '800' }}>التقاط صورة</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handlePickFromGallery}
                  disabled={submitting || photos.length >= MAX_DELIVERY_PHOTOS}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    paddingVertical: 10,
                    borderRadius: 10,
                    backgroundColor: THEME.surface,
                    borderWidth: 1,
                    borderColor: THEME.border,
                    opacity: submitting || photos.length >= MAX_DELIVERY_PHOTOS ? 0.5 : 1,
                  }}
                >
                  <ImagePlus size={15} color={THEME.text} />
                  <Text style={{ color: THEME.text, fontSize: 12, fontWeight: '800' }}>من المعرض</Text>
                </TouchableOpacity>
              </View>

              {photos.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingTop: 4 }}>
                  {photos.map((photo, idx) => (
                    <View key={`${photo.uri}_${idx}`} style={{ position: 'relative' }}>
                      <Image
                        source={{ uri: photo.uri }}
                        style={{
                          width: 74,
                          height: 74,
                          borderRadius: 10,
                          borderWidth: 1,
                          borderColor: THEME.border,
                        }}
                      />
                      {!submitting && (
                        <TouchableOpacity
                          onPress={() => removePhoto(idx)}
                          style={{
                            position: 'absolute',
                            top: -6,
                            right: -6,
                            width: 22,
                            height: 22,
                            borderRadius: 11,
                            backgroundColor: '#EF4444',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <XCircle size={14} color="#FFF" />
                        </TouchableOpacity>
                      )}
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>

            <View>
              <Text style={styles.fieldLabel}>ملاحظات (اختياري)</Text>
              <View style={[styles.inputWrapper, { height: 80, alignItems: 'flex-start', paddingVertical: 10, marginTop: 4 }]}>
                <TextInput
                  style={[styles.input, { height: '100%', textAlignVertical: 'top' }]}
                  value={notes}
                  editable={!submitting}
                  onChangeText={setNotes}
                  placeholder="أي ملاحظات حول التوصيل..."
                  placeholderTextColor={THEME.textMuted}
                  multiline
                />
              </View>
            </View>

            <TouchableOpacity
              style={[styles.galleryRow, { backgroundColor: unlockGallery ? 'rgba(16,185,129,0.08)' : THEME.bg, borderColor: unlockGallery ? 'rgba(16,185,129,0.3)' : THEME.border }]}
              onPress={() => !submitting && setUnlockGallery(p => !p)}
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
            <TouchableOpacity
              style={[styles.cancelBtn, { borderColor: THEME.border, opacity: submitting ? 0.5 : 1 }]}
              onPress={onClose}
              disabled={submitting}
            >
              <Text style={{ color: THEME.text, fontWeight: '700', fontSize: 14 }}>إلغاء</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.confirmBtn, { opacity: isConfirmBlocked ? 0.55 : 1 }]}
              onPress={handleConfirmPress}
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <ActivityIndicator color="#FFF" size="small" />
                  <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 13 }}>جاري الرفع والتأكيد...</Text>
                </>
              ) : (
                <>
                  <Check size={16} color="#FFF" />
                  <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 14 }}>تأكيد التوصيل</Text>
                </>
              )}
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
