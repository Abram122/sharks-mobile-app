import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

const GALLERY_BASE_URL = 'https://sharksgroup.cloud'; // Default fallback

const translations = {
  en: {
    title: "Sharks Group Red Sea",
    phone: "📞 +20 12 833 66 260",
    date: "Date",
    time: "Time",
    boat: "Boat",
    photographer: "Photographer",
    guest: "Guest",
    hotel: "Hotel",
    room: "Room Number",
    items: "Items",
    total: "Total",
    paid: "Paid",
    remaining: "Remaining",
    note: "Note",
    scan: "SCAN FOR GALLERY",
    validity: "Valid for 30 days",
    location: "📍 Sheraton road, Hurghada",
    thankYou: "*** THANK YOU — ENJOY YOUR MEMORIES! ***",
    noQr: "No QR Code",
    custPhone: "Phone",
    delivTime: "Delivery Time",
    delivLoc: "Delivery Location",
    today: "Today",
    tomorrow: "Tomorrow"
  },
  de: {
    title: "Sharks Group Red Sea",
    phone: "📞 +20 12 833 66 260",
    date: "Date",
    time: "Time",
    boat: "Boat",
    photographer: "Photographer",
    guest: "Guest",
    hotel: "Hotel",
    room: "Room Number",
    items: "Items",
    total: "Total",
    paid: "Paid",
    remaining: "Remaining",
    note: "Note",
    scan: "SCANNEN FÜR GALERIE",
    validity: "Gültig für 30 Tage",
    location: "📍 Sheraton road, Hurghada",
    thankYou: "*** THANK YOU — ENJOY YOUR MEMORIES! ***",
    noQr: "No QR Code",
    custPhone: "Telefon",
    delivTime: "Lieferzeit",
    delivLoc: "Lieferort",
    today: "Heute",
    tomorrow: "Morgen"
  },
  ru: {
    title: "Sharks Group Red Sea",
    phone: "📞 +20 12 833 66 260",
    date: "Date",
    time: "Time",
    boat: "Boat",
    photographer: "Photographer",
    guest: "Guest",
    hotel: "Hotel",
    room: "Room Number",
    items: "Items",
    total: "Total",
    paid: "Paid",
    remaining: "Remaining",
    note: "Note",
    scan: "СКАНИРУЙТЕ ДЛЯ ГАЛЕРЕИ",
    validity: "Действительно 30 дней",
    location: "📍 Sheraton road, Hurghada",
    thankYou: "*** THANK YOU — ENJOY YOUR MEMORIES! ***",
    noQr: "No QR Code",
    custPhone: "Телефон",
    delivTime: "Время доставки",
    delivLoc: "Место доставки",
    today: "Сегодня",
    tomorrow: "Завтра"
  },
  fr: {
    title: "Sharks Group Red Sea",
    phone: "📞 +20 12 833 66 260",
    date: "Date",
    time: "Time",
    boat: "Boat",
    photographer: "Photographer",
    guest: "Guest",
    hotel: "Hotel",
    room: "Room Number",
    items: "Items",
    total: "Total",
    paid: "Payé",
    remaining: "Remaining",
    note: "Note",
    scan: "SCANNER POUR LA GALERIE",
    validity: "Valable 30 jours",
    location: "📍 Sheraton road, Hurghada",
    thankYou: "*** THANK YOU — ENJOY YOUR MEMORIES! ***",
    noQr: "No QR Code",
    custPhone: "Téléphone",
    delivTime: "Heure de livraison",
    delivLoc: "Lieu de livraison",
    today: "Aujourd'hui",
    tomorrow: "Demain"
  },
  cs: {
    title: "Sharks Group Red Sea",
    phone: "📞 +20 12 833 66 260",
    date: "Date",
    time: "Time",
    boat: "Boat",
    photographer: "Photographer",
    guest: "Guest",
    hotel: "Hotel",
    room: "Room Number",
    items: "Items",
    total: "Total",
    paid: "Paid",
    remaining: "Remaining",
    note: "Note",
    scan: "SKENUJTE PRO GALERII",
    validity: "Platnost 30 dní",
    location: "📍 Sheraton road, Hurghada",
    thankYou: "*** THANK YOU — ENJOY YOUR MEMORIES! ***",
    noQr: "No QR Code",
    custPhone: "Telefon",
    delivTime: "Čas doručení",
    delivLoc: "Místo doručení",
    today: "Dnes",
    tomorrow: "Zítra"
  },
  pl: {
    title: "Sharks Group Red Sea",
    phone: "📞 +20 12 833 66 260",
    date: "Date",
    time: "Time",
    boat: "Boat",
    photographer: "Photographer",
    guest: "Guest",
    hotel: "Hotel",
    room: "Room Number",
    items: "Items",
    total: "Total",
    paid: "Paid",
    remaining: "Remaining",
    note: "Note",
    scan: "SKANUJ DLA GALERII",
    validity: "Ważne przez 30 dni",
    location: "📍 Sheraton road, Hurghada",
    thankYou: "*** THANK YOU — ENJOY YOUR MEMORIES! ***",
    noQr: "No QR Code",
    custPhone: "Telefon",
    delivTime: "Czas dostawy",
    delivLoc: "Miejsce dostawy",
    today: "Dzisiaj",
    tomorrow: "Jutro"
  },
  ro: {
    title: "Sharks Group Red Sea",
    phone: "📞 +20 12 833 66 260",
    date: "Date",
    time: "Time",
    boat: "Boat",
    photographer: "Photographer",
    guest: "Guest",
    hotel: "Hotel",
    room: "Room Number",
    items: "Items",
    total: "Total",
    paid: "Paid",
    remaining: "Remaining",
    note: "Note",
    scan: "SCANEAZĂ PENTRU GALERIE",
    validity: "VALABIL 30 DE ZILE",
    location: "📍 Sheraton road, Hurghada",
    thankYou: "*** THANK YOU — ENJOY YOUR MEMORIES! ***",
    noQr: "No QR Code",
    custPhone: "Telefon",
    delivTime: "Ora livrării",
    delivLoc: "Locul livrării",
    today: "Azi",
    tomorrow: "Mâine"
  },
  ar: {
    title: "شاركس جروب البحر الأحمر",
    phone: "📞 +20 12 833 66 260",
    date: "التاريخ",
    time: "الوقت",
    boat: "المركب",
    photographer: "المصور",
    guest: "العميل",
    hotel: "الفندق",
    room: "رقم الغرفة",
    items: "الأصناف",
    total: "الإجمالي",
    paid: "المدفوع",
    remaining: "المتبقي",
    note: "ملاحظة",
    scan: "امسح للكود",
    validity: "صالح لمدة 30 يوم",
    location: "📍 طريق الشيراتون، الغردقة",
    thankYou: "*** شكراً لكم — استمتعوا بذكرياتكم! ***",
    noQr: "لا يوجد كود",
    custPhone: "الهاتف",
    delivTime: "وقت التسليم",
    delivLoc: "موقع التسليم",
    today: "اليوم",
    tomorrow: "غداً"
  }
};

const formatDate = (day, month, year) => {
  if (!day || !month || !year) return '-';
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
};

const formatTime = (timeString) => {
  if (!timeString) return '-';
  const str = String(timeString);
  if (str.includes('T')) {
    const parts = str.split('T');
    if (parts[1]) {
      const timePart = parts[1].split('.')[0];
      const timeSplit = timePart.split(':');
      if (timeSplit[0] && timeSplit[1]) {
        return `${timeSplit[0].padStart(2, '0')}:${timeSplit[1].padStart(2, '0')}`;
      }
    }
  }
  if (str.includes(':')) {
    const parts = str.split(':');
    const hours = parts[0];
    const minutes = parts[1];
    if (hours && minutes) {
      const cleanMinutes = minutes.replace(/[^0-9]/g, '');
      return `${hours.padStart(2, '0')}:${cleanMinutes.padStart(2, '0')}`;
    }
  }
  return str;
};

export default function ReceiptTemplate({ ticket, language = 'en' }) {
  if (!ticket) return null;

  const t = translations[language] || translations.en;

  const renderItems = () => {
    const items = [];
    if (ticket.numberOfPhotos > 0 || ticket.deliveryMethods?.photoOnly?.enabled) items.push('Photo ☑');
    if (ticket.hasVideo) items.push('Video ☑');
    if (ticket.deliveryMethods?.usb?.enabled) items.push('USB ☑');
    if (ticket.deliveryMethods?.cd?.enabled) items.push('CD ☑');
    if (ticket.deliveryMethods?.link?.enabled) items.push('Link ☑');
    if (ticket.photoBook || ticket.deliveryMethods?.photoBook?.enabled) items.push('Book ☑');
    if (ticket.deliveryMethods?.edit?.enabled) items.push('Edit ☑');
    if (ticket.bigFrame || ticket.deliveryMethods?.bigFrame?.enabled) items.push('L.Frame ☑');
    if (ticket.smallFrame || ticket.deliveryMethods?.smallFrame?.enabled) items.push('S.Frame ☑');
    if (ticket.deliveryMethods?.mug?.enabled) items.push('Mug ☑');
    if (ticket.deliveryMethods?.print?.enabled) items.push('Print ☑');
    return items.join(' ');
  };

  const photographerNames = ticket.photographers?.map(p => p.firstName || p.name).filter(Boolean).join(', ') || '';
  
  const galleryUrl = ticket.serialNumber
    ? `${GALLERY_BASE_URL}/en/my-gallery?code=${ticket.serialNumber}`
    : null;

  const now = new Date();
  const datePrinted = now.toLocaleDateString('en-US', { 
    day: '2-digit', 
    month: 'short', 
    year: 'numeric', 
    hour: '2-digit', 
    minute: '2-digit', 
    hour12: false 
  });

  // Decide language direction (RTL for Arabic, LTR for others)
  const isRtl = language === 'ar';
  const textStyle = [styles.text, isRtl && styles.textRtl];
  const labelStyle = [styles.labelText, isRtl && styles.textRtl];
  const valueStyle = [styles.valueText, isRtl && styles.textRtl];

  return (
    <View style={styles.container}>
      {/* ── HEADER: Logo ── */}
      <View style={styles.headerLogo}>
        <Image
          source={require('../../assets/logo_dark.png')}
          style={styles.logo}
          resizeMode="contain"
        />
      </View>

      <Text style={styles.title}>{t.title}</Text>
      <Text style={styles.phone}>{t.phone}</Text>

      <View style={styles.dividerDashed} />

      {/* Details Section */}
      <View style={styles.detailsContainer}>
        {/* Date Row */}
        <View style={[styles.row, isRtl && styles.rowRtl]}>
          <Text style={labelStyle}>📅 {t.date}:</Text>
          <Text style={valueStyle}>{formatDate(ticket.day, ticket.month, ticket.year)}</Text>
        </View>

        {/* Time Row */}
        <View style={[styles.row, isRtl && styles.rowRtl]}>
          <Text style={labelStyle}>⏰ {t.time}:</Text>
          <Text style={valueStyle}>{formatTime(ticket.tripTime)}</Text>
        </View>

        {/* Boat Row */}
        <View style={[styles.row, isRtl && styles.rowRtl]}>
          <Text style={labelStyle}>⛵ {t.boat}:</Text>
          <Text style={valueStyle}>{ticket.boatName || 'Sharks Trip'}</Text>
        </View>

        {/* Photographer Row */}
        <View style={[styles.row, isRtl && styles.rowRtl]}>
          <Text style={labelStyle}>📷 {t.photographer}:</Text>
          <Text style={valueStyle}>{photographerNames || '-'}</Text>
        </View>

        <View style={styles.dividerDashed} />

        {/* Guest Row */}
        <View style={[styles.row, isRtl && styles.rowRtl]}>
          <Text style={labelStyle}>👤 {t.guest}:</Text>
          <Text style={valueStyle}>{ticket.clientName || '-'}</Text>
        </View>

        {/* Phone Row */}
        {ticket.clientPhone && (
          <View style={[styles.row, isRtl && styles.rowRtl]}>
            <Text style={labelStyle}>📞 {t.custPhone}:</Text>
            <Text style={valueStyle}>{ticket.clientPhone}</Text>
          </View>
        )}

        {/* Hotel Row */}
        <View style={[styles.row, isRtl && styles.rowRtl]}>
          <Text style={labelStyle}>🏨 {t.hotel}:</Text>
          <Text style={valueStyle}>{ticket.hotel || '-'}</Text>
        </View>

        {/* Room Row */}
        {ticket.roomNumber && (
          <View style={[styles.row, isRtl && styles.rowRtl]}>
            <Text style={labelStyle}>🔑 {t.room}:</Text>
            <Text style={valueStyle}>{ticket.roomNumber}</Text>
          </View>
        )}

        {/* Delivery Time */}
        {ticket.deliveryTime && (
          <View style={[styles.row, isRtl && styles.rowRtl]}>
            <Text style={labelStyle}>⏰ {t.delivTime}:</Text>
            <Text style={valueStyle}>
              {ticket.deliveryDate === 'tomorrow' ? `${t.tomorrow} ` : ''}
              {formatTime(ticket.deliveryTime)}
            </Text>
          </View>
        )}

        {/* Delivery Location */}
        {ticket.deliveryLocation && (
          <View style={[styles.row, isRtl && styles.rowRtl]}>
            <Text style={labelStyle}>📍 {t.delivLoc}:</Text>
            <Text style={valueStyle}>{ticket.deliveryLocation}</Text>
          </View>
        )}

        {/* Items */}
        <View style={[styles.row, isRtl && styles.rowRtl, { alignItems: 'flex-start' }]}>
          <Text style={labelStyle}>📦 {t.items}:</Text>
          <Text style={[valueStyle, { maxWidth: '70%', textAlign: isRtl ? 'left' : 'right' }]}>
            {renderItems() || '-'}
          </Text>
        </View>

        <View style={styles.dividerDashed} />

        {/* Total */}
        <View style={[styles.row, isRtl && styles.rowRtl]}>
          <Text style={[labelStyle, styles.boldText]}>💰 {t.total}:</Text>
          <Text style={[valueStyle, styles.boldText]}>
            {Number(ticket.price || 0)} {ticket.currency}
          </Text>
        </View>

        {/* Paid */}
        <View style={[styles.row, isRtl && styles.rowRtl]}>
          <Text style={[labelStyle, styles.boldText]}>💵 {t.paid}:</Text>
          <Text style={[valueStyle, styles.boldText]}>
            {Number(ticket.paid || 0)} {ticket.currency}
          </Text>
        </View>

        {/* Remaining */}
        {ticket.rest > 0 && (
          <View style={[styles.row, isRtl && styles.rowRtl]}>
            <Text style={[labelStyle, styles.boldText]}>💳 {t.remaining}:</Text>
            <Text style={[valueStyle, styles.boldText]}>
              {Number(ticket.rest)} {ticket.currency}
            </Text>
          </View>
        )}
      </View>

      {/* Note */}
      {ticket.note && (
        <View style={styles.widthFull}>
          <View style={styles.dividerDashed} />
          <View style={[styles.noteRow, isRtl && styles.rowRtl]}>
            <Text style={[labelStyle, styles.boldText]}>📝 {t.note}: </Text>
            <Text style={[valueStyle, { textAlign: isRtl ? 'right' : 'left', flex: 1 }]}>
              {ticket.note}
            </Text>
          </View>
        </View>
      )}

      <View style={styles.dividerDashed} />

      {/* ── QR CODE (Full width) ── */}
      <View style={styles.qrContainer}>
        <Text style={styles.scanText}>📢 {t.scan}</Text>
        {galleryUrl ? (
          <View style={styles.qrWrapper}>
            <QRCode
              value={galleryUrl}
              size={180}
              color="black"
              backgroundColor="white"
            />
            <View style={styles.serialBox}>
              <Text style={styles.serialText}>{ticket.serialNumber}</Text>
            </View>
          </View>
        ) : (
          <View style={styles.noQrBox}>
            <Text style={styles.noQrText}>{t.noQr}</Text>
          </View>
        )}
        <Text style={styles.validityText}>{t.validity}</Text>
      </View>

      {/* ── FOOTER ── */}
      <View style={styles.footer}>
        <Text style={styles.locationText}>{t.location}</Text>
        <View style={styles.dividerDashed} />
        <Text style={styles.thankYouText}>{t.thankYou}</Text>
        <Text style={styles.printedTimeText}>{datePrinted}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 384,
    backgroundColor: '#ffffff',
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  headerLogo: {
    alignItems: 'center',
    marginBottom: 4,
    marginTop: 0,
    width: '100%',
  },
  logo: {
    height: 75,
    width: 230,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000000',
    textAlign: 'center',
    marginBottom: 2,
  },
  phone: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000000',
    textAlign: 'center',
    marginBottom: 4,
  },
  dividerDashed: {
    width: '100%',
    height: 1,
    borderWidth: 1,
    borderColor: '#000000',
    borderStyle: 'dashed',
    marginVertical: 10,
  },
  detailsContainer: {
    width: '100%',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    width: '100%',
  },
  rowRtl: {
    flexDirection: 'row-reverse',
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    width: '100%',
    marginBottom: 6,
  },
  widthFull: {
    width: '100%',
  },
  labelText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000000',
  },
  valueText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000000',
    textAlign: 'right',
  },
  textRtl: {
    textAlign: 'right',
  },
  boldText: {
    fontWeight: '900',
  },
  qrContainer: {
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 10,
    width: '100%',
  },
  scanText: {
    fontWeight: 'bold',
    fontSize: 16,
    color: '#000000',
    marginBottom: 8,
    textAlign: 'center',
  },
  qrWrapper: {
    flexDirection: 'column',
    alignItems: 'center',
    width: '100%',
  },
  serialBox: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#000000',
    paddingVertical: 4,
    paddingHorizontal: 12,
  },
  serialText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000000',
    letterSpacing: 2,
  },
  noQrBox: {
    width: 180,
    height: 180,
    borderWidth: 1,
    borderColor: '#cccccc',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noQrText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000000',
  },
  validityText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000000',
    marginTop: 10,
    textAlign: 'center',
  },
  footer: {
    alignItems: 'center',
    marginTop: 10,
    width: '100%',
  },
  locationText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000000',
    textAlign: 'center',
    marginBottom: 4,
  },
  thankYouText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000000',
    textAlign: 'center',
    marginBottom: 4,
  },
  printedTimeText: {
    fontSize: 15,
    fontWeight: 'normal',
    color: '#000000',
    textAlign: 'center',
  },
});
