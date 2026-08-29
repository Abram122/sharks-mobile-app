import React, { useState, useMemo, memo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { radius, typography, shadows, spacing } from '../theme/tokens';
import { useTheme } from '../context/ThemeContext';
import {
  Printer, Edit, Anchor, Calendar, Clock, MapPin,
  Building2, AlertTriangle, CloudOff, ChevronDown, ChevronUp
} from 'lucide-react-native';

const TripGroup = memo(function TripGroup({ group, onEdit, onPrint }) {
  const trip = group?.trip;
  const tickets = group?.tickets || [];
  const { THEME } = useTheme();
  const styles = useMemo(() => createStyles(THEME), [THEME]);
  const [collapsed, setCollapsed] = useState(false);

  const tripDate = trip?.tripDate
    ? new Date(trip.tripDate).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' })
    : 'تاريخ غير محدد';

  const safeTickets = Array.isArray(tickets) ? tickets : [];
  const totalInEGP = safeTickets.reduce((s, t) => s + (t.priceInEGP || 0), 0);

  const totalPhotoBooks = safeTickets.reduce((sum, t) => {
    const isEnabled = t.photoBook || t.deliveryMethods?.photoBook?.enabled;
    const qty = isEnabled ? (Number(t.deliveryMethods?.photoBook?.quantity) || Number(t.photoBookQuantity) || 1) : 0;
    return sum + qty;
  }, 0);

  const totalUSBs = safeTickets.reduce((sum, t) => {
    const isEnabled = t.deliveryMethods?.usb?.enabled;
    const qty = isEnabled ? (Number(t.deliveryMethods?.usb?.quantity) || 1) : 0;
    return sum + qty;
  }, 0);

  return (
    <View style={styles.container}>
      {/* Trip Header (Touchable for collapsing/uncollapsing) */}
      <TouchableOpacity
        style={styles.header}
        activeOpacity={0.8}
        onPress={() => setCollapsed(!collapsed)}
      >
        <View style={styles.headerLeft}>
          <View style={styles.tripNameRow}>
            <Anchor color="#fff" size={16} strokeWidth={2.5} />
            <Text style={styles.tripName}>
              {trip?.boatId?.name || trip?.submarineId?.name || trip?.speedId?.name || trip?.supplierId?.name || trip?.name || (safeTickets[0]?.boatName) || 'رحلة'}
            </Text>
          </View>
          <View style={styles.tripDateRow}>
            <Calendar color="rgba(255,255,255,0.8)" size={12} strokeWidth={2.5} />
            <Text style={styles.tripDate}>{tripDate}</Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ alignItems: 'flex-end', gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                {totalPhotoBooks > 0 && (
                  <View style={styles.badgeItem}>
                    <Text style={styles.badgeText}>Book: {totalPhotoBooks}</Text>
                  </View>
                )}
                {totalUSBs > 0 && (
                  <View style={styles.badgeItem}>
                    <Text style={styles.badgeText}>USB: {totalUSBs}</Text>
                  </View>
                )}
                <Text style={styles.ticketCount}>{safeTickets.length} تذكرة</Text>
              </View>
              {totalInEGP > 0 && (
                <Text style={styles.total}>EGP {totalInEGP.toLocaleString()}</Text>
              )}
            </View>
            {collapsed ? (
              <ChevronDown color="#fff" size={20} strokeWidth={2.5} />
            ) : (
              <ChevronUp color="#fff" size={20} strokeWidth={2.5} />
            )}
          </View>
        </View>
      </TouchableOpacity>

      {/* Collapsible Tickets List */}
      {!collapsed && (
        <View>
          {safeTickets.length === 0 ? (
            <View style={{ padding: spacing.xl, alignItems: 'center', backgroundColor: THEME.bg }}>
              <Text style={{ color: THEME.textMuted, fontSize: typography.sm }}>لا توجد تذاكر لهذه الرحلة</Text>
            </View>
          ) : (
            safeTickets.map((ticket, idx) => (
              <TicketRow
                key={ticket._id || ticket.serialNumber || idx}
                ticket={ticket}
                onEdit={onEdit}
                onPrint={onPrint}
                THEME={THEME}
                styles={styles}
              />
            ))
          )}
        </View>
      )}
    </View>
  );
});

export default TripGroup;

const TicketRow = memo(function TicketRow({ ticket, onEdit, onPrint, THEME, styles }) {
  const isPending = ticket._isPending || ticket._isPendingUpdate;
  const isFailed = ticket._syncFailed;

  return (
    <View style={[styles.ticket, isPending && styles.ticketPending, isFailed && styles.ticketFailed]}>
      {/* Status strip */}
      {isPending && (
        <View style={[styles.pendingStrip, isFailed && { backgroundColor: THEME.danger + '1a' }]}>
          {isFailed ? <CloudOff color={THEME.danger} size={14} /> : <AlertTriangle color={THEME.warning} size={14} />}
          <Text style={[styles.pendingText, isFailed && { color: THEME.danger }]}>
            {isFailed ? 'فشل المزامنة - محلي فقط' : 'في انتظار المزامنة'}
          </Text>
        </View>
      )}

      <View style={styles.ticketBody}>
        <View style={styles.ticketLeft}>
          <Text style={styles.serial}>{ticket.serialNumber || '—'}</Text>
          <Text style={styles.client}>{ticket.clientName || 'Guest'}</Text>

          {ticket.hotel && (
            <View style={styles.detailRow}>
              <Building2 color={THEME.textMuted} size={14} />
              <Text style={styles.hotel}>{ticket.hotel} {ticket.roomNumber ? `#${ticket.roomNumber}` : ''}</Text>
            </View>
          )}

          {ticket.deliveryTime && (
            <View style={styles.detailRow}>
              <Clock color={THEME.textMuted} size={14} />
              <Text style={styles.time}>{ticket.deliveryTime}</Text>
            </View>
          )}

          {ticket.deliveryLocation && (
            <View style={styles.detailRow}>
              <MapPin color={THEME.textMuted} size={14} />
              <Text style={styles.location}>{ticket.deliveryLocation}</Text>
            </View>
          )}
        </View>
        <View style={styles.ticketRight}>
          <Text style={styles.price}>{ticket.currency || 'USD'} {ticket.price || 0}</Text>
          {ticket.priceInEGP > 0 && (
            <Text style={styles.egp}>EGP {(ticket.priceInEGP || 0).toLocaleString()}</Text>
          )}
          {ticket.paid !== undefined && (
            <Text style={styles.paid}>دفع: {ticket.paid || 0}</Text>
          )}
        </View>
      </View>

      {/* Actions */}
      <View style={styles.actions}>
        <TouchableOpacity style={styles.actionBtn} onPress={() => onPrint?.(ticket)}>
          <Printer color={THEME.textMuted} size={18} />
          <Text style={styles.actionText}>طباعة</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionBtn, styles.editBtn]} onPress={() => onEdit?.(ticket)}>
          <Edit color={THEME.primary} size={18} />
          <Text style={[styles.actionText, { color: THEME.primary }]}>تعديل</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
});

const createStyles = (THEME) => StyleSheet.create({
  container: {
    backgroundColor: THEME.surface, borderRadius: radius.lg,
    marginBottom: spacing.lg, overflow: 'hidden', ...shadows.md,
    borderWidth: 1, borderColor: THEME.border,
  },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: THEME.primary, padding: spacing.lg,
  },
  headerLeft: { flex: 1, gap: 4 },
  headerRight: { justifyContent: 'center' },
  tripNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tripName: { fontSize: typography.lg, fontWeight: '700', color: '#fff' },
  tripDateRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tripDate: { fontSize: typography.xs, color: 'rgba(255,255,255,0.8)', fontWeight: '500' },
  ticketCount: { fontSize: typography.sm, color: 'rgba(255,255,255,0.9)', fontWeight: '600' },
  badgeItem: {
    backgroundColor: 'rgba(0, 0, 0, 0.22)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  badgeText: {
    fontSize: 11,
    color: '#fff',
    fontWeight: '800',
  },
  total: { fontSize: typography.base, color: '#fff', fontWeight: '700', marginTop: 2 },

  ticket: { borderBottomWidth: 1, borderBottomColor: THEME.border },
  ticketPending: { backgroundColor: THEME.warning + '18' },
  ticketFailed: { backgroundColor: THEME.danger + '18' },

  pendingStrip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: THEME.warning + '25', paddingHorizontal: spacing.md, paddingVertical: 6,
    borderBottomWidth: 1, borderBottomColor: THEME.border
  },
  pendingText: { fontSize: typography.xs, color: THEME.warning, fontWeight: '700', textAlign: 'right' },

  ticketBody: { flexDirection: 'row', padding: spacing.md, justifyContent: 'space-between' },
  ticketLeft: { flex: 1, gap: 4 },
  ticketRight: { alignItems: 'flex-end', gap: 2, paddingTop: spacing.xs },

  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },

  serial: { fontSize: typography.sm, fontWeight: '800', color: THEME.primary, letterSpacing: 0.8 },
  client: { fontSize: typography.lg, fontWeight: '700', color: THEME.text, textAlign: 'left', marginBottom: 2 },
  hotel: { fontSize: typography.sm, color: THEME.textMuted },
  time: { fontSize: typography.sm, color: THEME.textMuted },
  location: { fontSize: typography.sm, color: THEME.textMuted },

  price: { fontSize: typography.lg, fontWeight: '800', color: THEME.text },
  egp: { fontSize: typography.sm, color: THEME.textMuted, fontWeight: '600' },
  paid: { fontSize: typography.xs, color: THEME.success, fontWeight: '700', marginTop: 4 },

  actions: {
    flexDirection: 'row', borderTopWidth: 1, borderTopColor: THEME.border,
    backgroundColor: THEME.bg,
  },
  actionBtn: {
    flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    gap: 6, paddingVertical: spacing.md,
  },
  editBtn: { borderLeftWidth: 1, borderLeftColor: THEME.border },
  actionText: { fontSize: typography.sm, fontWeight: '600', color: THEME.textMuted },
});
