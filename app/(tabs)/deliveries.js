import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, FlatList, StyleSheet, ActivityIndicator, RefreshControl,
  TouchableOpacity, TextInput, Modal, ScrollView, Platform, KeyboardAvoidingView,
  Alert, Linking
} from 'react-native';
import { taskService, galleryAccessService, supplierService, photographerService } from '../../src/services/services';
import { radius, typography, shadows, spacing } from '../../src/theme/tokens';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/context/AuthContext';
import {
  Camera, Clock, Calendar, Hash, Play, CheckCircle2, XCircle,
  Search, MapPin, BookOpen, Package,
  Usb, Disc, AlertCircle, Truck, Check, Undo2, User, Phone,
  Link as LinkIcon, Image as ImageIcon
} from 'lucide-react-native';
import AppHeader from '../../src/components/AppHeader';
import { SkeletonCard } from '../../src/components/SkeletonLoader';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const formatTime = (t) => {
  if (!t) return '';
  return t;
};

const getTaskDeliveryDate = (t) => {
  const ti = t.ticketInfo || {};
  const ticket = t.ticket || {};
  const year = ti.year || ticket.year || (t.createdAt ? new Date(t.createdAt).getFullYear() : new Date().getFullYear());
  const month = ti.month || ticket.month || (t.createdAt ? (new Date(t.createdAt).getMonth() + 1) : (new Date().getMonth() + 1));
  const day = ti.day || ticket.day || (t.createdAt ? new Date(t.createdAt).getDate() : new Date().getDate());
  
  const tripDate = new Date(year, month - 1, day);
  if (ti.deliveryDate === 'tomorrow') {
    tripDate.setDate(tripDate.getDate() + 1);
  }
  return tripDate.toLocaleDateString('en-CA'); // YYYY-MM-DD
};

// ─── Status config ────────────────────────────────────────────────────────────
const STATUS_CONFIG = {
  pending:      { label: 'Pending',     color: '#6B7280', bg: 'rgba(107,114,128,0.12)' },
  ready:        { label: 'Ready',       color: '#10B981', bg: 'rgba(16,185,129,0.12)'  },
  'in-progress':{ label: 'In Progress', color: '#F59E0B', bg: 'rgba(245,158,11,0.12)'  },
  completed:    { label: 'Done',        color: '#10B981', bg: 'rgba(16,185,129,0.12)'  },
};

// ─── Pill chip ────────────────────────────────────────────────────────────────
function Chip({ label, color, bg, Icon }) {
  return (
    <View style={{ backgroundColor: bg, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      {Icon && <Icon size={11} color={color} />}
      <Text style={{ color, fontSize: 11, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

// ─── Detail row ───────────────────────────────────────────────────────────────
function DetailRow({ Icon, label, value, THEME, color }) {
  if (!value && value !== 0) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
      <Icon size={13} color={color || THEME.textMuted} />
      <Text style={{ fontSize: 12, color: THEME.textMuted, fontWeight: '600' }}>{label}:</Text>
      <Text style={{ fontSize: 12, color: color || THEME.text, fontWeight: '700', flex: 1 }}>{value}</Text>
    </View>
  );
}

// ─── Task Card ────────────────────────────────────────────────────────────────
function TaskCard({ task, onAction, actionLoading, THEME, styles, currentUserId, userRole, onPhonePress }) {
  const ti = task.ticketInfo || {};
  const statusConf = STATUS_CONFIG[task.status] || STATUS_CONFIG.pending;
  const dm = ti.deliveryMethods || {};

  const isMyPick = task.pickedBy?._id?.toString() === currentUserId?.toString()
    || task.pickedBy?.toString() === currentUserId?.toString();
  const isLoading = actionLoading === task._id;

  const tripLeader = task.ticket?.tripLeader || task.ticket?.trip?.leaderId || task.ticketInfo?.tripLeader;
  const leaderName = tripLeader ? (tripLeader.nickName || `${tripLeader.firstName || ''} ${tripLeader.lastName || ''}`.trim() || '—') : '—';

  const handlePhonePress = (phone) => {
    if (!phone) return;
    onPhonePress(phone);
  };

  // Build delivery item chips
  const hasPhotoBook = ti.photoBook || dm.photoBook?.enabled || (dm.photoBook?.quantity || 0) > 0;
  const hasBigFrame  = ti.bigFrame  || dm.bigFrame?.enabled  || (dm.bigFrame?.quantity || 0) > 0;
  const hasSmallFrame= ti.smallFrame|| dm.smallFrame?.enabled || (dm.smallFrame?.quantity || 0) > 0;
  const mugQty   = (dm.mug?.enabled   || (dm.mug?.quantity || 0) > 0)   ? (dm.mug.quantity   || 1) : 0;
  const printQty = (dm.print?.enabled || (dm.print?.quantity || 0) > 0) ? (dm.print.quantity || 1) : 0;
  const usbQty   = (dm.usb?.enabled   || (dm.usb?.quantity || 0) > 0)   ? (dm.usb.quantity   || 1) : 0;
  const cdQty    = (dm.cd?.enabled    || (dm.cd?.quantity || 0) > 0)    ? (dm.cd.quantity    || 1) : 0;
  const photoQty = (dm.photoOnly?.enabled || (dm.photoOnly?.quantity || 0) > 0) ? (dm.photoOnly.quantity || 1) : 0;
  const linkEnabled = dm.link?.enabled || (dm.link?.quantity || 0) > 0;
  const photoBookQty  = ti.photoBookQuantity   || dm.photoBook?.quantity  || 1;
  const bigFrameQty   = ti.bigFrameQuantity    || dm.bigFrame?.quantity   || 1;
  const smallFrameQty = ti.smallFrameQuantity  || dm.smallFrame?.quantity || 1;

  const showDigital = !(userRole === 'delivery-responsible' && (ti.rest ?? 0) <= 0);

  const chips = [
    hasPhotoBook     && { label: `Album ×${photoBookQty}`, color: '#10B981', bg: 'rgba(16,185,129,0.12)',   Icon: BookOpen },
    hasBigFrame      && { label: `Big Frame ×${bigFrameQty}`,   color: '#10B981', bg: 'rgba(16,185,129,0.12)',   Icon: ImageIcon },
    hasSmallFrame    && { label: `Small Frame ×${smallFrameQty}`,color: '#10B981', bg: 'rgba(16,185,129,0.12)',  Icon: ImageIcon },
    mugQty   > 0     && { label: `Mug ×${mugQty}`,         color: '#10B981', bg: 'rgba(16,185,129,0.12)',   Icon: Package },
    printQty > 0     && { label: `Print ×${printQty}`,     color: '#10B981', bg: 'rgba(16,185,129,0.12)',   Icon: ImageIcon },
    photoQty > 0     && { label: `Photo ×${photoQty}`,     color: '#10B981', bg: 'rgba(16,185,129,0.12)',   Icon: ImageIcon },
    usbQty   > 0     && { label: `USB ×${usbQty}`,         color: '#6366F1', bg: 'rgba(99,102,241,0.12)',   Icon: Usb },
    cdQty    > 0     && { label: `CD ×${cdQty}`,           color: '#14B8A6', bg: 'rgba(20,184,166,0.12)',   Icon: Disc },
  ].filter(Boolean);

  // Accent border color based on content (mirror portal logic)
  let accentColor = '#10B981'; // emerald default for delivery
  if (chips.length > 0) {
    if (ti.hasVideo && chips.some(c => c.label === 'Video')) accentColor = '#0EA5E9';
    else if (hasPhotoBook || hasBigFrame || hasSmallFrame || mugQty > 0 || printQty > 0) accentColor = '#10B981';
  }

  return (
    <View style={[styles.card, { backgroundColor: THEME.surface, borderColor: THEME.border }]}>
      {/* Accent top bar */}
      <View style={{ height: 3, backgroundColor: accentColor, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg }} />

      <View style={{ padding: spacing.lg, gap: spacing.sm }}>

        {/* Header: serial + "My Pick" badge + status */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            {/* Serial + My Pick */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4, flexWrap: 'wrap' }}>
              <Text style={{ fontFamily: 'monospace', fontSize: 11, color: THEME.textMuted, backgroundColor: THEME.bg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1, borderColor: THEME.border }}>
                {ti.serialNumber || '—'}
              </Text>
              {isMyPick && task.status === 'in-progress' && (
                <View style={{ backgroundColor: 'rgba(16,185,129,0.12)', borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2 }}>
                  <Text style={{ fontSize: 10, fontWeight: '800', color: '#10B981' }}>My Pick</Text>
                </View>
              )}
            </View>

            {/* Hotel + Room */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <MapPin size={14} color={THEME.textMuted} />
              <Text style={{ fontSize: 16, fontWeight: '900', color: THEME.text, flex: 1 }} numberOfLines={1}>{ti.hotel || '—'}</Text>
              <Text style={{ fontSize: 13, color: THEME.textMuted }}>#{ti.roomNumber}</Text>
            </View>
          </View>

          <View style={[styles.statusBadge, { backgroundColor: statusConf.bg }]}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: statusConf.color }}>{statusConf.label}</Text>
          </View>
        </View>

        {/* Balance alert */}
        {ti.rest > 0 && (
          <View style={styles.collectAlert}>
            <AlertCircle size={14} color="#EF4444" />
            <Text style={{ fontSize: 12, color: '#EF4444', fontWeight: '800', flex: 1 }}>⚠ تحصيل المبلغ</Text>
            <Text style={{ fontSize: 16, fontWeight: '900', color: '#EF4444' }}>{ti.rest?.toLocaleString()} {ti.currency}</Text>
          </View>
        )}

        {/* Trip info grid */}
        <View style={{ backgroundColor: THEME.bg, borderRadius: radius.md, padding: spacing.md, gap: 2, borderWidth: 1, borderColor: THEME.border }}>
          <DetailRow Icon={User}     label="القائد"    value={leaderName} THEME={THEME} color="#8B5CF6" />
          <DetailRow Icon={Hash}     label="الصور"    value={ti.numberOfPhotos ?? '—'} THEME={THEME} />
          <DetailRow Icon={Calendar} label="التوصيل"  value={ti.deliveryDate === 'today' ? 'اليوم' : 'غداً'} THEME={THEME} />
          <DetailRow Icon={Clock}    label="وقت الرحلة" value={formatTime(ti.tripTime)} THEME={THEME} />
        </View>

        {/* Delivery location box */}
        <View style={{ backgroundColor: THEME.bg, borderRadius: radius.md, padding: spacing.md, gap: 2, borderWidth: 1, borderColor: THEME.border }}>
          <DetailRow Icon={MapPin} label="مكان التوصيل" value={ti.deliveryLocation || `${ti.hotel || ''} - غرفة ${ti.roomNumber || ''}`} THEME={THEME} />
          <DetailRow Icon={Clock}  label="وقت التوصيل"  value={formatTime(ti.deliveryTime)} THEME={THEME} />
          {ti.clientName ? <DetailRow Icon={User}   label="العميل"     value={ti.clientName} THEME={THEME} /> : null}
          {ti.clientPhone ? (
            <TouchableOpacity onPress={() => handlePhonePress(ti.clientPhone)} activeOpacity={0.7}>
              <DetailRow Icon={Phone} label="الهاتف" value={ti.clientPhone} THEME={THEME} color={THEME.primary} />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Chips */}
        {chips.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {chips.map((chip, i) => <Chip key={i} {...chip} />)}
          </View>
        )}

        {/* Note */}
        {ti.note ? (
          <View style={{ backgroundColor: 'rgba(245,158,11,0.08)', borderRadius: radius.md, padding: spacing.sm, borderLeftWidth: 3, borderLeftColor: '#F59E0B' }}>
            <Text style={{ fontSize: 12, color: THEME.textMuted, fontStyle: 'italic' }}>{ti.note}</Text>
          </View>
        ) : null}

        {/* Action buttons — role specific */}
        <View style={{ marginTop: spacing.xs, borderTopWidth: 1, borderTopColor: THEME.border, paddingTop: spacing.sm }}>

          {/* Completed */}
          {task.status === 'completed' && (
            <View style={styles.completedRow}>
              <CheckCircle2 size={16} color="#10B981" />
              <Text style={{ color: '#10B981', fontWeight: '700', fontSize: 13 }}>مكتمل</Text>
            </View>
          )}

          {/* Pending — waiting for previous stage */}
          {task.status === 'pending' && (
            <View style={styles.pendingRow}>
              <Clock size={14} color={THEME.textMuted} />
              <Text style={{ color: THEME.textMuted, fontSize: 12, fontWeight: '600' }}>في انتظار المرحلة السابقة</Text>
            </View>
          )}

          {userRole === 'delivery-responsible' ? (
            <>
              {/* Ready or In-Progress assigned to me but not my pick → Start Delivery */}
              {(task.status === 'ready' || (task.status === 'in-progress' && !isMyPick)) && (
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#10B981' }]}
                  onPress={() => onAction('start', task._id)}
                  disabled={isLoading}
                >
                  {isLoading
                    ? <ActivityIndicator color="#FFF" size="small" />
                    : <><Truck size={16} color="#FFF" /><Text style={styles.actionBtnText}>بدء التوصيل / في الطريق</Text></>
                  }
                </TouchableOpacity>
              )}

              {/* In-progress + my pick → Complete + Return */}
              {task.status === 'in-progress' && isMyPick && (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  {/* Return to queue (undo) */}
                  <TouchableOpacity
                    style={[styles.returnBtn, { borderColor: THEME.border, backgroundColor: 'rgba(239,68,68,0.08)' }]}
                    onPress={() => onAction('return', task._id)}
                    disabled={isLoading}
                  >
                    <Undo2 size={16} color="#EF4444" />
                  </TouchableOpacity>
                  {/* Complete Task */}
                  <TouchableOpacity
                    style={[styles.actionBtn, { flex: 1, backgroundColor: '#10B981' }]}
                    onPress={() => onAction('complete-delivery', task)}
                    disabled={isLoading}
                  >
                    {isLoading
                      ? <ActivityIndicator color="#FFF" size="small" />
                      : <><Check size={16} color="#FFF" /><Text style={styles.actionBtnText}>إتمام المهمة</Text></>
                    }
                  </TouchableOpacity>
                </View>
              )}

            </>
          ) : (
            <>
              {/* Ready → Start */}
              {task.status === 'ready' && (
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: THEME.primary }]}
                  onPress={() => onAction('start', task._id)}
                  disabled={isLoading}
                >
                  {isLoading
                    ? <ActivityIndicator color="#FFF" size="small" />
                    : <><Play size={16} color="#FFF" /><Text style={styles.actionBtnText}>بدء</Text></>
                  }
                </TouchableOpacity>
              )}

              {/* In-progress → Mark Done */}
              {task.status === 'in-progress' && (
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#10B981' }]}
                  onPress={() => onAction('complete', task._id)}
                  disabled={isLoading}
                >
                  {isLoading
                    ? <ActivityIndicator color="#FFF" size="small" />
                    : <><Check size={16} color="#FFF" /><Text style={styles.actionBtnText}>تعيين كمكتمل</Text></>
                  }
                </TouchableOpacity>
              )}
            </>
          )}

          {/* Manage Gallery Button for Delivery/Coordinator */}
          {['delivery-responsible', 'delivery-coordinator'].includes(userRole) && task.ticket?.gallery && (
            <TouchableOpacity
              style={{ 
                marginTop: 8, 
                paddingVertical: 8, 
                borderRadius: radius.md, 
                backgroundColor: task.ticket.gallery.accessEnabled ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)', 
                borderColor: task.ticket.gallery.accessEnabled ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)', 
                borderWidth: 1, 
                flexDirection: 'row', 
                alignItems: 'center', 
                justifyContent: 'center', 
                gap: 6 
              }}
              onPress={() => onAction('manage-gallery', task)}
            >
              <AlertCircle size={14} color={task.ticket.gallery.accessEnabled ? '#10B981' : '#EF4444'} />
              <Text style={{ color: task.ticket.gallery.accessEnabled ? '#10B981' : '#EF4444', fontWeight: '700', fontSize: 12 }}>
                إدارة المعرض ({task.ticket.gallery.accessEnabled ? 'مفتوح' : 'مغلق'})
              </Text>
            </TouchableOpacity>
          )}

        </View>
      </View>
    </View>
  );
}

// ─── Completion Modal (mirrors portal DeliveryModal) ──────────────────────────
function CompletionModal({ task, THEME, styles, onClose, onConfirm }) {
  const ti = task?.ticketInfo || {};
  const [cash, setCash] = useState(String(ti.rest || 0));
  const [notes, setNotes] = useState('');
  // Default: false if there is unpaid balance, true if fully paid
  const [unlockGallery, setUnlockGallery] = useState(!(ti.rest > 0));

  return (
    <Modal visible={!!task} transparent animationType="fade">
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.modalContent, { maxHeight: '90%' }]}>

          {/* Header — emerald gradient + title */}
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

            {/* Collect balance block (only if rest > 0) */}
            {ti.rest > 0 && (
              <View style={styles.collectBlock}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <Text style={{ fontWeight: '700', color: '#EF4444', fontSize: 14 }}>المبلغ المراد تحصيله</Text>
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

            {/* Notes */}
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

            {/* Unlock Gallery */}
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

          {/* Buttons */}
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

// ─── Gallery Modal ────────────────────────────────────────────────────────────
function GalleryModal({ task, THEME, styles, onClose, onToggle, loading }) {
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

function MobileSelect({ label, value, options, onSelect, placeholder, THEME, Icon }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  
  const selectedOption = options.find(o => String(o.value) === String(value));
  const filteredOptions = options.filter(opt => 
    (opt.label || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      <TouchableOpacity 
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: THEME.surface,
          borderColor: THEME.border,
          borderWidth: 1,
          borderRadius: 8,
          paddingHorizontal: 10,
          height: 38,
          flex: 1,
          gap: 6
        }} 
        activeOpacity={0.7} 
        onPress={() => { setSearch(''); setOpen(true); }}
      >
        {Icon && <Icon size={14} color={THEME.textMuted} />}
        <Text style={{ color: selectedOption ? THEME.text : THEME.textMuted, fontSize: 12, fontWeight: '700', flex: 1 }} numberOfLines={1}>
          {selectedOption ? selectedOption.label : placeholder}
        </Text>
        <Text style={{ color: THEME.textMuted, fontSize: 10 }}>▼</Text>
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="fade">
        <TouchableOpacity 
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.60)',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 20
          }} 
          activeOpacity={1} 
          onPress={() => setOpen(false)}
        >
          <View
            style={{
              backgroundColor: THEME.surface,
              borderRadius: 16,
              width: '100%',
              maxHeight: '70%',
              padding: 16,
              borderWidth: 1,
              borderColor: THEME.border
            }}
            onStartShouldSetResponder={() => true}
          >
            <Text style={{ fontSize: 16, fontWeight: '800', color: THEME.text, marginBottom: 12 }}>{label}</Text>

            <View style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: THEME.bg,
              borderWidth: 1,
              borderColor: THEME.border,
              borderRadius: 8,
              height: 40,
              paddingHorizontal: 10,
              marginBottom: 12
            }}>
              <TextInput
                style={{ flex: 1, color: THEME.text, fontSize: 14, fontWeight: '600', height: '100%' }}
                placeholder="بحث..."
                placeholderTextColor={THEME.textMuted}
                value={search}
                onChangeText={setSearch}
              />
            </View>

            <ScrollView style={{ maxHeight: 250 }}>
              {filteredOptions.length === 0 ? (
                <Text style={{ color: THEME.textMuted, textAlign: 'center', marginVertical: 20 }}>لم يتم العثور على نتائج</Text>
              ) : (
                filteredOptions.map(opt => {
                  const isSelected = String(value) === String(opt.value);
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      style={{
                        paddingVertical: 12,
                        paddingHorizontal: 10,
                        borderBottomWidth: 1,
                        borderBottomColor: THEME.border,
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        backgroundColor: isSelected ? 'rgba(16,185,129,0.08)' : 'transparent'
                      }}
                      onPress={() => { onSelect(opt.value); setOpen(false); }}
                    >
                      <Text style={{
                        fontSize: 14,
                        color: isSelected ? '#10B981' : THEME.text,
                        fontWeight: isSelected ? '700' : '500'
                      }}>
                        {opt.label}
                      </Text>
                      {isSelected && <Text style={{ color: '#10B981', fontWeight: 'bold' }}>✓</Text>}
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
            
            <TouchableOpacity 
              style={{
                marginTop: 12,
                paddingVertical: 10,
                backgroundColor: THEME.border,
                borderRadius: 8,
                alignItems: 'center'
              }}
              onPress={() => setOpen(false)}
            >
              <Text style={{ color: THEME.text, fontWeight: '700', fontSize: 13 }}>إغلاق</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function DeliveriesDashboard() {
  const { THEME } = useTheme();
  const { user } = useAuth();
  const userRole = user?.role || user?.admin?.role;
  const styles = useMemo(() => createStyles(THEME), [THEME]);

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);
  const [search, setSearch] = useState('');
  const [completedSearchDate, setCompletedSearchDate] = useState('');
  const [activeTab, setActiveTab] = useState(userRole === 'delivery-responsible' ? 'assigned' : 'all');
  const [toast, setToast] = useState({ visible: false, message: '', type: 'success' });
  const [deliveryModal, setDeliveryModal] = useState(null); // full task object
  const [galleryModal, setGalleryModal] = useState(null);
  const [galleryLoading, setGalleryLoading] = useState(false);

  const [selectedLeader, setSelectedLeader] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState('');
  const [leaders, setLeaders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [phoneModal, setPhoneModal] = useState(null); // { phone, cleanPhone }

  const currentUserId = user?._id || user?.id;

  useEffect(() => {
    const role = user?.role || user?.admin?.role;
    setActiveTab(role === 'delivery-responsible' ? 'assigned' : 'all');
  }, [user]);

  const showToast = (message, type = 'success') => {
    setToast({ visible: true, message, type });
    setTimeout(() => setToast(p => ({ ...p, visible: false })), 3000);
  };

  const fetchTasks = useCallback(async (silent = false) => {
    if (!user) return;
    if (!silent) setLoading(true);
    try {
      const userRole = user?.role || user?.admin?.role;
      const targetRole = userRole === 'delivery-responsible' ? 'delivery-responsible' : 'photographer';
      const res = await taskService.getAll({ assignedTo: targetRole });
      let data = res.data?.data || res.data || [];
      if (!Array.isArray(data)) data = [];

      // Sort: my picks first (mirror portal sort)
      if (userRole === 'delivery-responsible') {
        data.sort((a, b) => {
          const myA = a.pickedBy?._id?.toString() === currentUserId?.toString() || a.pickedBy?.toString() === currentUserId?.toString();
          const myB = b.pickedBy?._id?.toString() === currentUserId?.toString() || b.pickedBy?.toString() === currentUserId?.toString();
          if (myA && !myB) return -1;
          if (!myA && myB) return 1;
          return new Date(b.createdAt) - new Date(a.createdAt);
        });
      }

      setTasks(data);
    } catch (err) {
      showToast('Failed to load tasks', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, currentUserId]);

  useEffect(() => { fetchTasks(); }, [fetchTasks]);

  useEffect(() => {
    const role = user?.role || user?.admin?.role;
    if (role === 'delivery-responsible') {
      supplierService.getAll().then(res => {
        const data = Array.isArray(res.data) ? res.data : (res.data?.data || []);
        setSuppliers(data.filter(s => s.status === 'active'));
      }).catch(console.error);

      photographerService.getAll({ limit: 1000 }).then(res => {
        const data = Array.isArray(res.data) ? res.data : (res.data?.data || res || []);
        setLeaders(data.filter(p => !p.partiallyRemoved && p.status === 'Active'));
      }).catch(console.error);
    }
  }, [user]);

  const onRefresh = () => { setRefreshing(true); fetchTasks(true); };

  const handlePhonePress = (phone) => {
    if (!phone) return;
    const cleanPhone = phone.replace(/\D/g, '');
    setPhoneModal({ phone, cleanPhone });
  };

  const handleAction = async (type, payload) => {
    if (type === 'complete-delivery') {
      setDeliveryModal(payload); // payload = full task
      return;
    }
    
    if (type === 'manage-gallery') {
      setGalleryModal(payload);
      return;
    }

    const taskId = typeof payload === 'string' ? payload : payload?._id;
    setActionLoading(taskId);
    try {
      if (type === 'pick') {
        await taskService.start(taskId);
        showToast('Task picked! 🚚', 'success');
      } else if (type === 'start') {
        await taskService.start(taskId);
        showToast('Task started! ▶', 'success');
      } else if (type === 'complete') {
        await taskService.complete(taskId);
        showToast('Task completed! ✅', 'success');
      } else if (type === 'return') {
        await taskService.returnToQueue(taskId);
        showToast('Returned to queue', 'success');
      }
      await fetchTasks(true);
    } catch (err) {
      showToast(err.response?.data?.message || 'Action failed', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeliveryConfirm = async (taskId, data) => {
    setDeliveryModal(null);
    setActionLoading(taskId);
    try {
      await taskService.updateDelivery(taskId, data);
      await taskService.complete(taskId);
      showToast('Delivery completed! 🎉', 'success');
      await fetchTasks(true);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to complete delivery', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleGallery = async (galleryId, currentAccess) => {
    setGalleryLoading(true);
    try {
      await galleryAccessService.toggle(galleryId);
      // Optimistically flip the accessEnabled flag in local state immediately
      setTasks(prev => prev.map(t => {
        if (t.ticket?.gallery?._id?.toString() === galleryId?.toString()) {
          return {
            ...t,
            ticket: {
              ...t.ticket,
              gallery: {
                ...t.ticket.gallery,
                accessEnabled: !currentAccess
              }
            }
          };
        }
        return t;
      }));
      showToast('Gallery access updated', 'success');
      setGalleryModal(null);
      // Also do a silent full refresh to get authoritative server state
      fetchTasks(true);
    } catch (error) {
      showToast(error.response?.data?.message || 'Failed to toggle gallery', 'error');
    } finally {
      setGalleryLoading(false);
    }
  };


  // Delivery runner filtered tasks (filter out digital-only tasks with rest === 0)
  const deliveryRunnerTasks = useMemo(() => {
    const role = user?.role || user?.admin?.role;
    if (role !== 'delivery-responsible') return tasks;
    return tasks.filter(t => {
      const ti = t.ticketInfo || {};
      const dm = ti.deliveryMethods || {};
      
      const hasPhotoBook = ti.photoBook || dm.photoBook?.enabled || (dm.photoBook?.quantity || 0) > 0;
      const hasBigFrame = ti.bigFrame || dm.bigFrame?.enabled || (dm.bigFrame?.quantity || 0) > 0;
      const hasSmallFrame = ti.smallFrame || dm.smallFrame?.enabled || (dm.smallFrame?.quantity || 0) > 0;
      const mugQty = (dm.mug?.enabled || (dm.mug?.quantity || 0) > 0) ? (dm.mug.quantity || 1) : 0;
      const printQty = (dm.print?.enabled || (dm.print?.quantity || 0) > 0) ? (dm.print.quantity || 1) : 0;
      const photoQty = (dm.photoOnly?.enabled || (dm.photoOnly?.quantity || 0) > 0) ? (dm.photoOnly.quantity || 1) : 0;
      const usbQty = (dm.usb?.enabled || (dm.usb?.quantity || 0) > 0) ? (dm.usb.quantity || 1) : 0;
      const cdQty = (dm.cd?.enabled || (dm.cd?.quantity || 0) > 0) ? (dm.cd.quantity || 1) : 0;

      const hasPhysical = hasPhotoBook || hasBigFrame || hasSmallFrame || mugQty > 0 || printQty > 0 || photoQty > 0 || usbQty > 0 || cdQty > 0;
      if (hasPhysical) return true;
      
      return (ti.rest ?? 0) > 0;
    });
  }, [tasks, user]);

  // ── Tabs (mirror portal DELIVERY_TABS / STAGE_TABS) ────────────────────────
  const TABS = useMemo(() => {
    const role = user?.role || user?.admin?.role;
    if (role === 'delivery-responsible') {
      // NOTE: The API already filters tasks by assignedDeliverer === currentUser._id
      // So all tasks in deliveryRunnerTasks already belong to the current user
      const assignedCount = deliveryRunnerTasks.filter(t => {
        if (t.status !== 'ready' && t.status !== 'in-progress') return false;
        
        if (selectedLeader) {
          const leaderId = t.ticket?.tripLeader?._id?.toString() 
              || t.ticket?.tripLeader?.toString()
              || t.ticket?.trip?.leaderId?._id?.toString()
              || t.ticket?.trip?.leaderId?.toString();
          if (leaderId !== selectedLeader) return false;
        }
        if (selectedSupplier) {
          const taskSupplierId = t.ticketInfo?.supplier?._id?.toString() || t.ticketInfo?.supplier?.toString();
          if (taskSupplierId !== selectedSupplier) return false;
        }
        return true;
      }).length;
      
      const doneCount = deliveryRunnerTasks.filter(t => {
        if (t.status !== 'completed') return false;
        
        if (completedSearchDate) {
          if (!t.completedAt) return false;
          const compDate = new Date(t.completedAt).toLocaleDateString('en-CA');
          if (compDate !== completedSearchDate) return false;
        }
        if (selectedLeader) {
          const leaderId = t.ticket?.tripLeader?._id?.toString() 
              || t.ticket?.tripLeader?.toString()
              || t.ticket?.trip?.leaderId?._id?.toString()
              || t.ticket?.trip?.leaderId?.toString();
          if (leaderId !== selectedLeader) return false;
        }
        if (selectedSupplier) {
          const taskSupplierId = t.ticketInfo?.supplier?._id?.toString() || t.ticketInfo?.supplier?.toString();
          if (taskSupplierId !== selectedSupplier) return false;
        }
        return true;
      }).length;

      return [
        { id: 'assigned', label: 'تذاكري المسندة', count: assignedCount },
        { id: 'completed', label: 'مكتملة', count: doneCount },
      ];
    } else {
      return [
        { id: 'all',       label: 'All',        count: tasks.length },
        { id: 'pending',   label: 'Pending',   count: tasks.filter(t => t.status === 'pending').length },
        { id: 'ready',     label: 'Ready',      count: tasks.filter(t => t.status === 'ready').length },
        { id: 'in-progress', label: 'In Progress', count: tasks.filter(t => t.status === 'in-progress').length },
        { id: 'completed', label: 'Done',       count: tasks.filter(t => t.status === 'completed').length },
      ];
    }
  }, [tasks, deliveryRunnerTasks, currentUserId, user, completedSearchDate, selectedLeader, selectedSupplier]);

  // ── Filter ─────────────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    let result = deliveryRunnerTasks;
    const role = user?.role || user?.admin?.role;

    if (role === 'delivery-responsible') {
      // NOTE: API already filters by assignedDeliverer so all tasks belong to current user
      if (activeTab === 'assigned') {
        result = deliveryRunnerTasks.filter(t => t.status === 'ready' || t.status === 'in-progress');
      } else if (activeTab === 'completed') {
        result = deliveryRunnerTasks.filter(t => t.status === 'completed');
      }
      
      if (completedSearchDate && activeTab === 'completed') {
        result = result.filter(t => {
          if (!t.completedAt) return false;
          const compDate = new Date(t.completedAt).toLocaleDateString('en-CA');
          return compDate === completedSearchDate;
        });
      }

      if (selectedLeader) {
        result = result.filter(t => {
          const leaderId = t.ticket?.tripLeader?._id?.toString() 
              || t.ticket?.tripLeader?.toString()
              || t.ticket?.trip?.leaderId?._id?.toString()
              || t.ticket?.trip?.leaderId?.toString();
          return leaderId === selectedLeader;
        });
      }

      if (selectedSupplier) {
        result = result.filter(t => {
          const taskSupplierId = t.ticketInfo?.supplier?._id?.toString() || t.ticketInfo?.supplier?.toString();
          return taskSupplierId === selectedSupplier;
        });
      }
    } else {
      if (activeTab === 'pending')      result = tasks.filter(t => t.status === 'pending');
      else if (activeTab === 'ready')    result = tasks.filter(t => t.status === 'ready');
      else if (activeTab === 'in-progress') result = tasks.filter(t => t.status === 'in-progress');
      else if (activeTab === 'completed') result = tasks.filter(t => t.status === 'completed');
    }

    if (search) {
      const q = search.toLowerCase();
      result = result.filter(t => {
        const ti = t.ticketInfo || {};
        return (
          (ti.serialNumber || '').toLowerCase().includes(q) ||
          (ti.hotel || '').toLowerCase().includes(q) ||
          (ti.clientName || '').toLowerCase().includes(q)
        );
      });
    }

    return result;
  }, [tasks, deliveryRunnerTasks, activeTab, search, currentUserId, userRole, completedSearchDate, selectedLeader, selectedSupplier]);

  const isDelivery = userRole === 'delivery-responsible';
  const themeColor = isDelivery ? '#10B981' : '#8B5CF6';
  const themeBgLight = isDelivery ? 'rgba(16,185,129,0.12)' : 'rgba(139,92,246,0.12)';
  const HeaderIcon = isDelivery ? Truck : Camera;
  const dashboardTitle = isDelivery ? 'تذاكري المسندة' : 'Photographer Dashboard';

  return (
    <View style={[styles.container, { backgroundColor: THEME.bg }]}>

      {/* ── App Header ── */}
      <AppHeader title="Sharks Deliveries" subtitle={isDelivery ? 'جدول التسليمات المسندة' : 'Photographer Delivery Dashboard'} />

      {/* ── Tabs (scrollable) ── */}
      {TABS.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsRow}
          style={{ height: 48, flexGrow: 0, flexShrink: 0, marginBottom: spacing.xs }}
        >
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.tab, active && { backgroundColor: themeColor, borderColor: themeColor }]}
                onPress={() => setActiveTab(tab.id)}
              >
                <Text style={[styles.tabText, { color: active ? '#FFF' : THEME.textMuted }]}>
                  {tab.label}
                </Text>
                <View style={[styles.tabBadge, { backgroundColor: active ? 'rgba(255,255,255,0.25)' : THEME.border }]}>
                  <Text style={[styles.tabBadgeText, { color: active ? '#FFF' : THEME.textMuted }]}>{tab.count}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {/* ── Search ── */}
      <View style={[styles.searchBar, { backgroundColor: THEME.surface, borderColor: THEME.border }]}>
        <Search size={16} color={THEME.textMuted} />
        <TextInput
          style={[styles.searchInput, { color: THEME.text }]}
          placeholder="ابحث بالرقم التسلسلي، الفندق، العميل..."
          placeholderTextColor={THEME.textMuted}
          value={search}
          onChangeText={setSearch}
          scrollEnabled={false}
          multiline={false}
        />
      </View>

      {/* ── Filters (Leader, Supplier, Date Picker) ── */}
      {isDelivery && (
        <View style={{
          marginHorizontal: spacing.lg,
          marginBottom: spacing.sm,
          gap: 8,
        }}>
          {/* Dropdown Filters row */}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <MobileSelect
              label="اختر القائد"
              value={selectedLeader}
              options={[
                { value: '', label: 'كل القادة' },
                ...leaders.map(l => ({
                  value: l._id,
                  label: l.nickName || l.fullName || [l.firstName, l.lastName].filter(Boolean).join(' ') || l.username || '—'
                }))
              ]}
              onSelect={setSelectedLeader}
              placeholder="كل القادة"
              THEME={THEME}
              Icon={User}
            />

            <MobileSelect
              label="اختر المورد"
              value={selectedSupplier}
              options={[
                { value: '', label: 'كل الموردين' },
                ...suppliers.map(s => ({
                  value: s._id,
                  label: s.name
                }))
              ]}
              onSelect={setSelectedSupplier}
              placeholder="كل الموردين"
              THEME={THEME}
              Icon={Camera}
            />
          </View>

          {/* Date Picker row */}
          <View style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: THEME.surface,
            borderColor: THEME.border,
            borderWidth: 1,
            borderRadius: radius.lg,
            paddingHorizontal: spacing.md,
            height: 40,
            ...shadows.sm,
          }}>
            {completedSearchDate ? (
              <TouchableOpacity 
                style={{ padding: 6 }}
                onPress={() => {
                  const d = new Date(completedSearchDate);
                  d.setDate(d.getDate() - 1);
                  setCompletedSearchDate(d.toLocaleDateString('en-CA'));
                }}
              >
                <Text style={{ color: themeColor, fontSize: 18, fontWeight: '900' }}>‹</Text>
              </TouchableOpacity>
            ) : (
              <View style={{ width: 24 }} />
            )}
            
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Calendar size={14} color={THEME.textMuted} />
              <Text style={{ color: THEME.text, fontSize: 13, fontWeight: '700' }}>
                {completedSearchDate ? completedSearchDate : 'كل التواريخ'}
              </Text>
            </View>
            
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {completedSearchDate ? (
                <>
                  {completedSearchDate !== new Date().toLocaleDateString('en-CA') && (
                    <TouchableOpacity 
                      style={{ paddingVertical: 3, paddingHorizontal: 6, backgroundColor: themeBgLight, borderRadius: 6 }}
                      onPress={() => setCompletedSearchDate(new Date().toLocaleDateString('en-CA'))}
                    >
                      <Text style={{ color: themeColor, fontSize: 10, fontWeight: '700' }}>اليوم</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity 
                    style={{ paddingVertical: 3, paddingHorizontal: 6, backgroundColor: 'rgba(239,68,68,0.1)', borderRadius: 6 }}
                    onPress={() => setCompletedSearchDate('')}
                  >
                    <Text style={{ color: '#EF4444', fontSize: 10, fontWeight: '700' }}>الكل</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity 
                  style={{ paddingVertical: 3, paddingHorizontal: 6, backgroundColor: themeBgLight, borderRadius: 6 }}
                  onPress={() => setCompletedSearchDate(new Date().toLocaleDateString('en-CA'))}
                >
                  <Text style={{ color: themeColor, fontSize: 10, fontWeight: '700' }}>تصفية بالتاريخ</Text>
                </TouchableOpacity>
              )}
              
              {completedSearchDate ? (
                <TouchableOpacity 
                  style={{ padding: 6 }}
                  onPress={() => {
                    const d = new Date(completedSearchDate);
                    d.setDate(d.getDate() + 1);
                    setCompletedSearchDate(d.toLocaleDateString('en-CA'));
                  }}
                >
                  <Text style={{ color: themeColor, fontSize: 18, fontWeight: '900' }}>›</Text>
                </TouchableOpacity>
              ) : (
                <View style={{ width: 24 }} />
              )}
            </View>
          </View>
        </View>
      )}

      {/* ── List ── */}
      {loading ? (
        <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.xs }}>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={item => item._id}
          extraData={[tasks, actionLoading]}
          maxToRenderPerBatch={10}
          initialNumToRender={8}
          windowSize={7}
          removeClippedSubviews={Platform.OS === 'android'}
          renderItem={({ item }) => (
            <TaskCard
              task={item}
              onAction={handleAction}
              actionLoading={actionLoading}
              THEME={THEME}
              styles={styles}
              currentUserId={currentUserId}
              userRole={userRole}
              onPhonePress={handlePhonePress}
            />
          )}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[themeColor]} />}
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: 100, gap: spacing.md }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <HeaderIcon size={40} color={THEME.textMuted} />
              <Text style={[styles.emptyText, { color: THEME.textMuted }]}>لا توجد مهام حالياً</Text>
            </View>
          }
        />
      )}

      {/* ── Toast ── */}
      {toast.visible && (
        <View style={[styles.toast, {
          backgroundColor: THEME.surface,
          borderLeftColor: toast.type === 'success' ? themeColor : '#EF4444',
        }]}>
          {toast.type === 'success'
            ? <CheckCircle2 size={18} color={themeColor} />
            : <XCircle size={18} color="#EF4444" />
          }
          <Text style={{ color: THEME.text, fontSize: 14, fontWeight: '600', flex: 1 }}>{toast.message}</Text>
        </View>
      )}

      {/* ── Completion Modal ── */}
      {deliveryModal && (
        <CompletionModal
          task={deliveryModal}
          THEME={THEME}
          styles={styles}
          onClose={() => setDeliveryModal(null)}
          onConfirm={handleDeliveryConfirm}
        />
      )}

      {/* ── Gallery Modal ── */}
      {galleryModal && (
        <GalleryModal
          task={galleryModal}
          THEME={THEME}
          styles={styles}
          onClose={() => setGalleryModal(null)}
          onToggle={handleToggleGallery}
          loading={galleryLoading}
        />
      )}

      {/* ── Phone App Picker Modal ── */}
      {phoneModal && (
        <Modal visible={true} transparent animationType="slide">
          <TouchableOpacity
            style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }}
            activeOpacity={1}
            onPress={() => setPhoneModal(null)}
          >
            <View
              style={{ backgroundColor: THEME.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, gap: 10 }}
              onStartShouldSetResponder={() => true}
            >
              <Text style={{ fontSize: 16, fontWeight: '800', color: THEME.text }}>Open in App</Text>
              <Text style={{ fontSize: 13, color: THEME.textMuted, marginBottom: 6 }}>{phoneModal.phone}</Text>
              {[
                { label: '💬 WhatsApp', url: `https://wa.me/${phoneModal.cleanPhone}`, color: '#25D366' },
                { label: '✈️  Telegram',  url: `https://t.me/+${phoneModal.cleanPhone}`,  color: '#229ED9' },
                { label: '📱 Viber',     url: `viber://chat?number=%2B${phoneModal.cleanPhone}`, color: '#7360F2' },
              ].map(app => (
                <TouchableOpacity
                  key={app.label}
                  style={{ flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: THEME.bg, borderRadius: 12, borderWidth: 1, borderColor: THEME.border }}
                  onPress={() => { setPhoneModal(null); Linking.openURL(app.url).catch(() => {}); }}
                >
                  <Text style={{ fontSize: 15, color: app.color, fontWeight: '700' }}>{app.label}</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={{ marginTop: 4, padding: 14, backgroundColor: THEME.border, borderRadius: 12, alignItems: 'center' }}
                onPress={() => setPhoneModal(null)}
              >
                <Text style={{ color: THEME.text, fontWeight: '700', fontSize: 14 }}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>
      )}
    </View>
  );
}

const createStyles = (THEME) => StyleSheet.create({
  container: { flex: 1 },

  header: {
    margin: spacing.lg,
    marginBottom: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...shadows.sm,
  },
  headerIcon: {
    width: 44, height: 44, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center',
  },
  headerTitle: { fontSize: typography.lg, fontWeight: '800' },
  refreshBtn: {
    width: 36, height: 36, borderRadius: 10,
    justifyContent: 'center', alignItems: 'center',
    backgroundColor: THEME.bg,
  },

  tabsRow: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    flexDirection: 'row',
    gap: 6,
  },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: THEME.border,
    backgroundColor: THEME.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tabText: { fontSize: 12, fontWeight: '700' },
  tabBadge: {
    paddingHorizontal: 6, paddingVertical: 2,
    borderRadius: 99,
    minWidth: 20, alignItems: 'center',
  },
  tabBadgeText: { fontSize: 10, fontWeight: '800' },

  searchBar: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    height: 44,
  },
  searchInput: { flex: 1, height: '100%', paddingVertical: 0, fontSize: 14, fontWeight: '500' },

  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    ...shadows.sm,
  },
  statusBadge: {
    paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: radius.full,
  },
  collectAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239,68,68,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.18)',
    borderRadius: radius.md,
    padding: 10,
  },
  actionBtn: {
    borderRadius: radius.md,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    ...shadows.sm,
  },
  actionBtnText: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  returnBtn: {
    width: 44, height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  completedRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10,
  },
  pendingRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10,
    backgroundColor: THEME.bg, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: THEME.border,
  },

  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40, gap: 12 },
  emptyText: { fontSize: 14, fontWeight: '600', textAlign: 'center' },

  toast: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 20,
    left: 16, right: 16,
    borderRadius: 10,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderLeftWidth: 4,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    zIndex: 9999,
  },

  // ── Completion Modal ─────────────────────────────────────────────────────
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.60)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: THEME.surface,
    borderRadius: 24,
    overflow: 'hidden',
    width: '100%',
    borderWidth: 1,
    borderColor: THEME.border,
    ...shadows.sm,
  },
  modalHeader: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    backgroundColor: 'rgba(16,185,129,0.06)',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '900',
  },
  collectBlock: {
    backgroundColor: 'rgba(239,68,68,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.2)',
    borderRadius: 14,
    padding: 14,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: THEME.textMuted,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.bg,
    borderWidth: 1.5,
    borderColor: THEME.border,
    borderRadius: radius.md,
    height: 48,
    paddingHorizontal: 12,
  },
  input: {
    flex: 1,
    color: THEME.text,
    fontSize: 15,
    height: '100%',
    fontWeight: '600',
  },
  galleryRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 1,
  },
  btnRow: {
    flexDirection: 'row',
    padding: 16,
    borderTopWidth: 1,
    gap: 10,
  },
  cancelBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  confirmBtn: {
    flex: 1,
    flexDirection: 'row',
    height: 46,
    borderRadius: radius.md,
    backgroundColor: '#10B981',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    ...shadows.sm,
  },
});
