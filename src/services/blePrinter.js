import { Platform, PermissionsAndroid } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Buffer } from 'buffer';
import cp864Map from './cp864.json';

const PRINTER_KEY = 'saved_printer_id';
export { cp864Map };

// ─── Inline Arabic Reshaper (no external deps, React Native safe) ─────────────
// Maps each Arabic base letter to its 4 forms: [isolated, final, initial, medial]
const ARABIC_FORMS = {
  0x0621: [0xFE80],                                     // Hamza
  0x0622: [0xFE81, 0xFE82],                             // Alef with Madda
  0x0623: [0xFE83, 0xFE84],                             // Alef with Hamza above
  0x0624: [0xFE85, 0xFE86],                             // Waw with Hamza
  0x0625: [0xFE87, 0xFE88],                             // Alef with Hamza below
  0x0626: [0xFE89, 0xFE8A, 0xFE8B, 0xFE8C],            // Yeh with Hamza
  0x0627: [0xFE8D, 0xFE8E],                             // Alef
  0x0628: [0xFE8F, 0xFE90, 0xFE91, 0xFE92],            // Ba
  0x0629: [0xFE93, 0xFE94],                             // Teh Marbuta
  0x062A: [0xFE95, 0xFE96, 0xFE97, 0xFE98],            // Teh
  0x062B: [0xFE99, 0xFE9A, 0xFE9B, 0xFE9C],            // Theh
  0x062C: [0xFE9D, 0xFE9E, 0xFE9F, 0xFEA0],            // Jeem
  0x062D: [0xFEA1, 0xFEA2, 0xFEA3, 0xFEA4],            // Ha
  0x062E: [0xFEA5, 0xFEA6, 0xFEA7, 0xFEA8],            // Kha
  0x062F: [0xFEA9, 0xFEAA],                             // Dal
  0x0630: [0xFEAB, 0xFEAC],                             // Thal
  0x0631: [0xFEAD, 0xFEAE],                             // Ra
  0x0632: [0xFEAF, 0xFEB0],                             // Zain
  0x0633: [0xFEB1, 0xFEB2, 0xFEB3, 0xFEB4],            // Seen
  0x0634: [0xFEB5, 0xFEB6, 0xFEB7, 0xFEB8],            // Sheen
  0x0635: [0xFEB9, 0xFEBA, 0xFEBB, 0xFEBC],            // Sad
  0x0636: [0xFEBD, 0xFEBE, 0xFEBF, 0xFEC0],            // Dad
  0x0637: [0xFEC1, 0xFEC2, 0xFEC3, 0xFEC4],            // Tah
  0x0638: [0xFEC5, 0xFEC6, 0xFEC7, 0xFEC8],            // Zah
  0x0639: [0xFEC9, 0xFECA, 0xFECB, 0xFECC],            // Ain
  0x063A: [0xFECD, 0xFECE, 0xFECF, 0xFED0],            // Ghain
  0x0641: [0xFED1, 0xFED2, 0xFED3, 0xFED4],            // Fa
  0x0642: [0xFED5, 0xFED6, 0xFED7, 0xFED8],            // Qaf
  0x0643: [0xFED9, 0xFEDA, 0xFEDB, 0xFEDC],            // Kaf
  0x0644: [0xFEDD, 0xFEDE, 0xFEDF, 0xFEE0],            // Lam
  0x0645: [0xFEE1, 0xFEE2, 0xFEE3, 0xFEE4],            // Meem
  0x0646: [0xFEE5, 0xFEE6, 0xFEE7, 0xFEE8],            // Noon
  0x0647: [0xFEE9, 0xFEEA, 0xFEEB, 0xFEEC],            // Heh
  0x0648: [0xFEED, 0xFEEE],                             // Waw
  0x0649: [0xFEEF, 0xFEF0],                             // Alef Maqsura
  0x064A: [0xFEF1, 0xFEF2, 0xFEF3, 0xFEF4],            // Yeh
  0x0671: [0xFB50, 0xFB51],                             // Alef Wasla
  0x06CC: [0xFBFC, 0xFBFD, 0xFBFE, 0xFBFF],            // Farsi Yeh
};

// Letters that do NOT connect to the NEXT letter (right-side joiners only)
const NON_JOINING = new Set([
  0x0621, 0x0622, 0x0623, 0x0624, 0x0625, 0x0627, 0x062F,
  0x0630, 0x0631, 0x0632, 0x0648, 0x0649, 0x0671
]);

export const reshapeArabic = (text) => {
  if (!text) return text;
  const codePoints = [...text].map(c => c.codePointAt(0));
  const result = [];
  for (let i = 0; i < codePoints.length; i++) {
    const cp = codePoints[i];
    const forms = ARABIC_FORMS[cp];
    if (!forms) { result.push(String.fromCodePoint(cp)); continue; }
    const prevCp = i > 0 ? codePoints[i - 1] : null;
    const nextCp = i < codePoints.length - 1 ? codePoints[i + 1] : null;
    const connectsPrev = prevCp && ARABIC_FORMS[prevCp] && !NON_JOINING.has(prevCp);
    const connectsNext = nextCp && ARABIC_FORMS[nextCp];
    let formIdx;
    if (connectsPrev && connectsNext && forms.length >= 4) formIdx = 2; // medial -> fallback to initial (index 2) for CP864
    else if (connectsPrev && forms.length >= 2) formIdx = 0;            // final -> fallback to isolated (index 0) for CP864
    else if (connectsNext && forms.length >= 3) formIdx = 2;            // initial (index 2)
    else formIdx = 0;                                                   // isolated (index 0)

    // Some letters only have 2 forms (like Waw, Ra, etc.) where index 2 doesn't exist
    // If we request index 2 and it doesn't exist, fallback to index 0
    if (formIdx >= forms.length) formIdx = 0;

    result.push(String.fromCodePoint(forms[formIdx]));
  }
  return result.join('');
};

const reshaper = { convertArabic: reshapeArabic };

const RTL_RANGE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

const stripEmojis = (str) => {
  if (typeof str !== 'string') return '';
  return str
    .replace(/[\uD800-\uDFFF]./g, '') // Remove surrogate pairs (emojis)
    .replace(/[\u2600-\u27BF]/g, ''); // Remove common symbols
};

const bidi = (str) => {
  if (!str || !RTL_RANGE.test(str)) return str;
  let reversed = str.split('').reverse().join('');
  // Un-reverse embedded LTR tokens (numbers, English words, punctuation associated with them)
  reversed = reversed.replace(/[a-zA-Z0-9\-\+\(\)\:\.\,]+/g, (m) => m.split('').reverse().join(''));
  return reversed;
};

const strToCP864 = (str) => {
  const bytes = [];
  for (let i = 0; i < str.length; i++) {
    const char = str[i];
    const code = char.charCodeAt(0);
    if (code < 128) {
      bytes.push(code);
    } else if (cp864Map[code] !== undefined) {
      bytes.push(cp864Map[code]);
    } else if (code === 1564) {
      bytes.push(172); // Arabic comma
    } else {
      bytes.push(0x3F); // fallback to '?'
    }
  }
  return Buffer.from(bytes);
};

// ─── Translations ─────────────────────────────────────────────────────────────
const defaultLabels = {
  title: "Sharks Group Red Sea",
  phone: "Tel: +20 12 833 66 260",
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
  location: "Sheraton road, Hurghada",
  thankYou: "*** THANK YOU -- ENJOY YOUR MEMORIES! ***",
  noQr: "No QR Code",
  custPhone: "Phone",
  delivTime: "Delivery Time",
  delivLoc: "Delivery Location",
  today: "Today",
  tomorrow: "Tomorrow"
};

const translations = {
  en: {
    title: "Sharks Group Red Sea", phone: "Tel: +20 12 833 66 260", date: "Date", time: "Time", boat: "Boat", photographer: "Photographer",
    guest: "Guest", hotel: "Hotel", room: "Room Number", items: "Items", total: "Total", paid: "Paid", remaining: "Remaining",
    note: "Note", scan: "SCAN FOR GALLERY", validity: "Valid for 30 days", location: "Sheraton road, Hurghada",
    thankYou: "*** THANK YOU — ENJOY YOUR MEMORIES! ***", noQr: "No QR Code", custPhone: "Phone", delivTime: "Delivery Time",
    delivLoc: "Delivery Location", today: "Today", tomorrow: "Tomorrow",
    emailPrinted: "Email Printed", yes: "Yes", no: "No"
  },
  de: {
    title: "Sharks Group Red Sea", phone: "Tel: +20 12 833 66 260", date: "Date", time: "Time", boat: "Boat", photographer: "Photographer",
    guest: "Guest", hotel: "Hotel", room: "Room Number", items: "Items", total: "Total", paid: "Paid", remaining: "Remaining",
    note: "Note", scan: "SCANNEN FUR GALERIE", validity: "Gultig fur 30 Tage", location: "Sheraton road, Hurghada",
    thankYou: "*** THANK YOU — ENJOY YOUR MEMORIES! ***", noQr: "No QR Code", custPhone: "Telefon", delivTime: "Lieferzeit",
    delivLoc: "Lieferort", today: "Heute", tomorrow: "Morgen",
    emailPrinted: "E-Mail gedruckt", yes: "Ja", no: "Nein"
  },
  ru: {
    title: "Sharks Group Red Sea", phone: "Tel: +20 12 833 66 260", date: "Date", time: "Time", boat: "Boat", photographer: "Photographer",
    guest: "Guest", hotel: "Hotel", room: "Room Number", items: "Items", total: "Total", paid: "Paid", remaining: "Remaining",
    note: "Note", scan: "SKANIRUYTE DLYA GALEREI", validity: "Deystvitelno 30 dney", location: "Sheraton road, Hurghada",
    thankYou: "*** THANK YOU — ENJOY YOUR MEMORIES! ***", noQr: "No QR Code", custPhone: "Telefon", delivTime: "Vremya dostavki",
    delivLoc: "Mesto dostavki", today: "Segodnya", tomorrow: "Zavtra",
    emailPrinted: "Email напечатан", yes: "Да", no: "Нет"
  },
  fr: {
    title: "Sharks Group Red Sea", phone: "Tel: +20 12 833 66 260", date: "Date", time: "Time", boat: "Boat", photographer: "Photographer",
    guest: "Guest", hotel: "Hotel", room: "Room Number", items: "Items", total: "Total", paid: "Paye", remaining: "Remaining",
    note: "Note", scan: "SCANNER POUR LA GALERIE", validity: "Valable 30 jours", location: "Sheraton road, Hurghada",
    thankYou: "*** THANK YOU — ENJOY YOUR MEMORIES! ***", noQr: "No QR Code", custPhone: "Telephone", delivTime: "Heure de livraison",
    delivLoc: "Lieu de livraison", today: "Aujourd'hui", tomorrow: "Demain",
    emailPrinted: "E-mail imprimé", yes: "Oui", no: "Non"
  },
  cs: {
    title: "Sharks Group Red Sea", phone: "Tel: +20 12 833 66 260", date: "Date", time: "Time", boat: "Boat", photographer: "Photographer",
    guest: "Guest", hotel: "Hotel", room: "Room Number", items: "Items", total: "Total", paid: "Paid", remaining: "Remaining",
    note: "Note", scan: "SKENUJTE PRO GALERII", validity: "Platnost 30 dni", location: "Sheraton road, Hurghada",
    thankYou: "*** THANK YOU — ENJOY YOUR MEMORIES! ***", noQr: "No QR Code", custPhone: "Telefon", delivTime: "Cas doruceni",
    delivLoc: "Misto doruceni", today: "Dnes", tomorrow: "Zitra",
    emailPrinted: "E-mail vytištěn", yes: "Ano", no: "Ne"
  },
  pl: {
    title: "Sharks Group Red Sea", phone: "Tel: +20 12 833 66 260", date: "Date", time: "Time", boat: "Boat", photographer: "Photographer",
    guest: "Guest", hotel: "Hotel", room: "Room Number", items: "Items", total: "Total", paid: "Paid", remaining: "Remaining",
    note: "Note", scan: "SKANUJ DLA GALERII", validity: "Wazne przez 30 dni", location: "Sheraton road, Hurghada",
    thankYou: "*** THANK YOU — ENJOY YOUR MEMORIES! ***", noQr: "No QR Code", custPhone: "Telefon", delivTime: "Czas dostawy",
    delivLoc: "Miejsce dostawy", today: "Dzisiaj", tomorrow: "Jutro",
    emailPrinted: "E-mail wydrukowany", yes: "Tak", no: "Nie"
  },
  ro: {
    title: "Sharks Group Red Sea", phone: "Tel: +20 12 833 66 260", date: "Date", time: "Time", boat: "Boat", photographer: "Photographer",
    guest: "Guest", hotel: "Hotel", room: "Room Number", items: "Items", total: "Total", paid: "Paid", remaining: "Remaining",
    note: "Note", scan: "SCANEAZA PENTRU GALERIE", validity: "VALABIL 30 DE ZILE", location: "Sheraton road, Hurghada",
    thankYou: "*** THANK YOU — ENJOY YOUR MEMORIES! ***", noQr: "No QR Code", custPhone: "Telefon", delivTime: "Delivery Time",
    delivLoc: "Delivery Location", today: "Today", tomorrow: "Tomorrow",
    emailPrinted: "E-mail tipărit", yes: "Da", no: "Nu"
  },
  ar: {
    title: "شاركس جروب البحر الأحمر", phone: "هاتف: +20 12 833 66 260", date: "التاريخ", time: "الوقت", boat: "المركب", photographer: "المصور",
    guest: "العميل", hotel: "الفندق", room: "رقم الغرفة", items: "الأصناف", total: "الإجمالي", paid: "المدفوع", remaining: "المتبقي",
    note: "ملاحظة", scan: "امسح للكود", validity: "صالح لمدة 30 يوم", location: "طريق الشيراتون، الغردقة",
    thankYou: "*** شكراً لكم — استمتعوا بذكرياتكم! ***", noQr: "لا يوجد كود", custPhone: "الهاتف", delivTime: "وقت التسليم",
    delivLoc: "موقع التسليم", today: "اليوم", tomorrow: "غداً",
    emailPrinted: "طباعة البريد", yes: "نعم", no: "لا"
  }
};

const GALLERY_BASE_URL = process.env.EXPO_PUBLIC_LANDING_URL || 'https://sharksgroup.cloud';

// ─── Helpers ──────────────────────────────────────────────────────────────────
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
      const timeSplit = parts[1].split('.')[0].split(':');
      if (timeSplit[0] && timeSplit[1]) return `${timeSplit[0].padStart(2, '0')}:${timeSplit[1].padStart(2, '0')}`;
    }
  }
  if (str.includes(':')) {
    const parts = str.split(':');
    if (parts[0] && parts[1]) {
      return `${parts[0].padStart(2, '0')}:${parts[1].replace(/[^0-9]/g, '').padStart(2, '0')}`;
    }
  }
  return str;
};

const getItemsString = (ticket) => {
  const items = [];
  if (ticket.numberOfPhotos > 0) items.push('Photo');
  if (ticket.deliveryMethods?.photoOnly?.enabled) items.push('Ph.Only');
  if (ticket.deliveryMethods?.usb?.enabled) items.push('USB');
  if (ticket.deliveryMethods?.cd?.enabled) items.push('CD');
  if (ticket.deliveryMethods?.link?.enabled) items.push('Link');
  if (ticket.photoBook || ticket.deliveryMethods?.photoBook?.enabled) items.push('Book');
  if (ticket.deliveryMethods?.bigFrame?.enabled) items.push('L.Frame');
  if (ticket.deliveryMethods?.smallFrame?.enabled) items.push('S.Frame');
  if (ticket.deliveryMethods?.mug?.enabled) items.push('Mug');
  if (ticket.deliveryMethods?.print?.enabled) items.push('Print');
  if (ticket.deliveryMethods?.edit?.enabled) items.push('Edit');
  if (ticket.hasVideo || ticket.deliveryMethods?.video?.enabled) items.push('Video');
  return items.join(', ');
};

// ─── Printer stub for web ─────────────────────────────────────────────────────
const webStub = {
  getSavedPrinterId: async () => null,
  savePrinterId: async () => { },
  clearSavedPrinter: async () => { },
  scanAndPick: (_onDevice, onStop) => { setTimeout(onStop, 100); },
  print: async () => { throw new Error('الطباعة عبر Bluetooth غير متاحة على الويب'); },
};

// ─── Real BLE printer (native only) ──────────────────────────────────────────
const createNativePrinter = () => {
  const { BleManager } = require('react-native-ble-plx');

  const ESC = 0x1b;
  const GS = 0x1d;
  const cmd = {
    init: () => Buffer.from([ESC, 0x40]),
    // Cancel Chinese mode (FS .), Select CP864 Arabic page (ESC t 22)
    enableArabic: () => Buffer.from([0x1C, 0x2E, ESC, 0x74, 22]),
    alignCenter: () => Buffer.from([ESC, 0x61, 0x01]),
    alignLeft: () => Buffer.from([ESC, 0x61, 0x00]),
    bold: (on) => Buffer.from([ESC, 0x45, on ? 1 : 0]),
    fontSize: (n) => Buffer.from([GS, 0x21, n]),
    feed: (n = 1) => Buffer.from([ESC, 0x64, n]),
    cut: () => Buffer.from([GS, 0x56, 0x41, 0x03]),
    text: (s) => {
      const shaped = reshaper.convertArabic(stripEmojis(String(s)));
      const bidiStr = bidi(shaped);
      return Buffer.concat([strToCP864(bidiStr), Buffer.from('\n')]);
    },
    textLR: (left, right) => {
      const MAX_CHARS = 32;
      const leftClean = stripEmojis(String(left));
      const rightClean = stripEmojis(String(right));

      const leftShaped = reshaper.convertArabic(leftClean);
      const rightShaped = reshaper.convertArabic(rightClean);

      const spaceCount = Math.max(1, MAX_CHARS - leftShaped.length - rightShaped.length);
      const spaces = ' '.repeat(spaceCount);

      const bidiLeft = bidi(leftShaped);
      const bidiRight = bidi(rightShaped);

      return Buffer.concat([strToCP864(`${bidiLeft}${spaces}${bidiRight}`), Buffer.from('\n')]);
    },
    qrcode: (url) => {
      const qrcodeData = Buffer.from(url);
      const store_len = qrcodeData.length + 3;
      const pL = Math.floor(store_len % 256);
      const pH = Math.floor(store_len / 256);

      return Buffer.concat([
        Buffer.from([0x1d, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00]), // Model 2
        Buffer.from([0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, 0x08]), // Size 8
        Buffer.from([0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x30]), // Error L
        Buffer.from([0x1d, 0x28, 0x6b, pL, pH, 0x31, 0x50, 0x30]), // Store data
        qrcodeData,
        Buffer.from([0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30]), // Print
      ]);
    }
  };

  let manager = null;
  const getManager = () => {
    if (!manager) {
      try { manager = new BleManager(); } catch (err) {
        throw new Error('تعذّر تشغيل محرك Bluetooth.\n\n' + err.message);
      }
    }
    return manager;
  };

  const buildReceipt = (ticket, lang = 'en') => {
    const tLang = translations[lang] || translations.en;
    const t = { ...defaultLabels, scan: tLang.scan, validity: tLang.validity };
    const chunks = [];
    const append = (...buffers) => chunks.push(...buffers);

    append(cmd.init());
    append(cmd.enableArabic());

    append(cmd.alignCenter(), cmd.bold(true));
    append(cmd.text(t.title));
    append(cmd.bold(false));
    append(cmd.text(t.phone));
    append(cmd.text('--------------------------------'));

    append(cmd.alignLeft());
    const dateStr = formatDate(ticket.day, ticket.month, ticket.year);
    const timeStr = formatTime(ticket.tripTime);
    append(cmd.textLR(`${t.date}:`, dateStr));
    append(cmd.textLR(`${t.time}:`, timeStr));
    append(cmd.textLR(`${t.boat}:`, ticket.boatName || 'Sharks Trip'));

    const photographerNames = ticket.photographers
      ?.map(p => {
        if (!p || typeof p !== 'object') return null; // skip raw ID strings
        return p.nickName
          || [p.firstName, p.lastName].filter(Boolean).join(' ')
          || p.fullName
          || p.username
          || null;
      })
      .filter(Boolean)
      .join(', ') || '-';
    append(cmd.textLR(`${t.photographer}:`, photographerNames));

    append(cmd.text('--------------------------------'));
    append(cmd.textLR(`${t.guest}:`, ticket.clientName || '-'));
    if (ticket.clientPhone) append(cmd.textLR(`${t.custPhone}:`, ticket.clientPhone));
    const hasEmail = ticket.clientEmail && ticket.clientEmail.trim();
    if (hasEmail) {
      append(cmd.textLR(`Email:`, ticket.clientEmail));
    }
    append(cmd.textLR(`${t.hotel}:`, ticket.hotel || '-'));
    if (ticket.roomNumber) append(cmd.textLR(`${t.room}:`, ticket.roomNumber));

    if (ticket.deliveryTime) {
      const dTime = (ticket.deliveryDate === 'tomorrow' ? `${t.tomorrow} ` : '') + formatTime(ticket.deliveryTime);
      append(cmd.textLR(`${t.delivTime}:`, dTime));
    }
    if (ticket.deliveryLocation) {
      append(cmd.textLR(`${t.delivLoc}:`, ticket.deliveryLocation));
    }

    const itemsStr = getItemsString(ticket);
    append(cmd.textLR(`${t.items}:`, itemsStr || '-'));

    append(cmd.text('--------------------------------'));
    append(cmd.textLR(`${t.total}:`, `${Number(ticket.price || 0)} ${ticket.currency || ''}`));
    append(cmd.textLR(`${t.paid}:`, `${Number(ticket.paid || 0)} ${ticket.currency || ''}`));
    if (ticket.rest > 0) {
      append(cmd.textLR(`${t.remaining}:`, `${Number(ticket.rest)} ${ticket.currency || ''}`));
    }

    if (ticket.note) {
      append(cmd.text('--------------------------------'));
      append(cmd.text(`${t.note}: ${ticket.note}`));
    }

    append(cmd.text('--------------------------------'));
    append(cmd.alignCenter());
    append(cmd.text(t.scan));

    const galleryUrl = ticket.serialNumber ? `${GALLERY_BASE_URL}/en/my-gallery?code=${ticket.serialNumber}` : null;

    if (galleryUrl) {
      append(cmd.feed(1));
      append(cmd.qrcode(galleryUrl));
      append(cmd.feed(1));
      append(cmd.text(`[ ${ticket.serialNumber} ]`));
    } else {
      append(cmd.text(t.noQr));
    }

    append(cmd.feed(1));
    append(cmd.text(t.validity));
    append(cmd.feed(1));

    append(cmd.text('--------------------------------'));
    append(cmd.text(t.location));
    append(cmd.text(t.thankYou));
    const now = new Date();
    const datePrinted = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    append(cmd.text(datePrinted));

    append(cmd.feed(4), cmd.cut());
    return Buffer.concat(chunks);
  };

  const KNOWN_PRINTER_SERVICES = [
    '000018f0-0000-1000-8000-00805f9b34fb',
    'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
    '0000ff00-0000-1000-8000-00805f9b34fb',
    '0000ffe0-0000-1000-8000-00805f9b34fb',
    '0000fff0-0000-1000-8000-00805f9b34fb',
    '00001101-0000-1000-8000-00805f9b34fb',
  ];

  const findWritableChar = async (device) => {
    const services = await device.services();
    for (const knownUUID of KNOWN_PRINTER_SERVICES) {
      const match = services.find((s) => s.uuid.toLowerCase() === knownUUID.toLowerCase());
      if (match) {
        const chars = await device.characteristicsForService(match.uuid);
        const writable = chars.find((c) => c.isWritableWithResponse) || chars.find((c) => c.isWritableWithoutResponse);
        if (writable) return { serviceUUID: match.uuid, charUUID: writable.uuid, withResponse: writable.isWritableWithResponse };
      }
    }
    for (const service of services) {
      try {
        const chars = await device.characteristicsForService(service.uuid);
        const writable = chars.find((c) => c.isWritableWithResponse) || chars.find((c) => c.isWritableWithoutResponse);
        if (writable) return { serviceUUID: service.uuid, charUUID: writable.uuid, withResponse: writable.isWritableWithResponse };
      } catch { }
    }
    return null;
  };

  return {
    getSavedPrinterId: async () => AsyncStorage.getItem(PRINTER_KEY),
    savePrinterId: async (id) => AsyncStorage.setItem(PRINTER_KEY, id),
    clearSavedPrinter: async () => AsyncStorage.removeItem(PRINTER_KEY),

    enableBluetooth: async () => {
      const ble = getManager();
      const state = await ble.state();
      if (state === 'PoweredOn') return true;
      try {
        if (Platform.OS === 'android') {
          await ble.enable();
          return true;
        }
        return false;
      } catch (err) {
        return false;
      }
    },

    scanAndPick: (onDeviceFound, timeoutMs = 8000) => {
      return new Promise(async (resolve, reject) => {
        try {
          if (Platform.OS === 'android') {
            let granted = false;
            if (Platform.Version >= 31) {
              const result = await PermissionsAndroid.requestMultiple([
                PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
                PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
              ]);
              granted = result['android.permission.BLUETOOTH_SCAN'] === 'granted' &&
                result['android.permission.BLUETOOTH_CONNECT'] === 'granted';
            } else {
              const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
              granted = result === 'granted';
            }
            if (!granted) return reject(new Error('يجب منح صلاحيات البلوتوث والموقع للبحث عن الطابعات.'));
          }

          const ble = getManager();
          try {
            const state = await ble.state();
            if (state !== 'PoweredOn' && Platform.OS === 'android') {
              await Promise.race([
                ble.enable(),
                new Promise((_, r) => setTimeout(() => r(new Error('timeout')), 3000))
              ]);
            }
          } catch (e) {
            console.warn('Bluetooth enable timeout or error', e);
          }

          const found = new Map();
          ble.startDeviceScan(null, null, (error, device) => {
            if (error) {
              ble.stopDeviceScan();
              if (error.errorCode === 601) return reject(new Error('يرجى تفعيل الـ Location للبحث عن أجهزة البلوتوث'));
              return reject(error);
            }
            if (!device || !device.name) return;
            if (!found.has(device.id)) {
              found.set(device.id, device);
              onDeviceFound({ id: device.id, name: device.name });
            }
          });

          setTimeout(() => {
            ble.stopDeviceScan();
            resolve();
          }, timeoutMs);
        } catch (err) {
          reject(new Error(err.message || 'تعذر تشغيل البلوتوث، تأكد من الأذونات.'));
        }
      });
    },

    print: async (ticket, deviceId, lang = 'en') => {
      const ble = getManager();

      // Ensure Bluetooth is enabled before connecting (Android only)
      try {
        const state = await ble.state();
        if (state !== 'PoweredOn' && Platform.OS === 'android') {
          await Promise.race([
            ble.enable(),
            new Promise((_, r) => setTimeout(() => r(new Error('timeout')), 3000))
          ]);
        }
      } catch (e) {
        console.warn('[BLEPrinter] Bluetooth enable check failed/timeout:', e.message);
      }

      const data = buildReceipt(ticket, lang);

      let device;
      try {
        device = await ble.connectToDevice(deviceId, { timeout: 6000 });
        await device.discoverAllServicesAndCharacteristics();
      } catch (err) {
        throw new Error(`فشل الاتصال بالطابعة: ${err.message}`);
      }

      try {
        const target = await findWritableChar(device);
        if (!target) {
          throw new Error('لم يتم العثور على خاصية طباعة في هذا الجهاز.\nتأكد أن الجهاز المختار هو طابعة حرارية تدعم BLE.');
        }

        const chunkSize = 182;
        for (let i = 0; i < data.length; i += chunkSize) {
          const chunk = data.slice(i, i + chunkSize);
          if (target.withResponse) {
            await device.writeCharacteristicWithResponseForService(target.serviceUUID, target.charUUID, chunk.toString('base64'));
          } else {
            await device.writeCharacteristicWithoutResponseForService(target.serviceUUID, target.charUUID, chunk.toString('base64'));
          }
        }
        return true;
      } finally {
        if (device) {
          await device.cancelConnection().catch(() => { });
        }
      }
    },
  };
};

export const blePrinter = Platform.OS === 'web' ? webStub : createNativePrinter();
export const printerService = blePrinter;
