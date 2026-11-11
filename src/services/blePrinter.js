import { Platform, PermissionsAndroid } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Buffer } from 'buffer';
import cp864Map from './cp864.json';
import { getLogoEscPosCommands } from './logoRaster';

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
  enjoy: "*** ENJOY YOUR MEMORIES! ***",
  supportProblems: "For problems or inquiries:",
  supportQrLabel: "SCAN FOR SUPPORT LINK",
  orWhatsApp: "Or via WhatsApp:",
  noQr: "No QR Code",
  custPhone: "Phone",
  delivTime: "Delivery Time",
  delivLoc: "Delivery Location",
  today: "Today",
  tomorrow: "Tomorrow"
};

const translations = {
  en: {
    date: "Date", time: "Time", boat: "Boat", photographer: "Photographer",
    guest: "Guest", hotel: "Hotel", room: "Room Number", items: "Items", total: "Total", paid: "Paid", remaining: "Remaining",
    note: "Note", scan: "SCAN FOR GALLERY", validity: "Valid for 30 days",
    enjoy: "*** ENJOY YOUR MEMORIES! ***", supportProblems: "For problems or inquiries:",
    supportQrLabel: "SCAN FOR SUPPORT LINK", orWhatsApp: "Or via WhatsApp & Viber:",
    noQr: "No QR Code", custPhone: "Phone", delivTime: "Delivery Time",
    delivLoc: "Delivery Location", today: "Today", tomorrow: "Tomorrow",
    emailPrinted: "Email Printed", yes: "Yes", no: "No"
  },
  de: {
    date: "Date", time: "Time", boat: "Boat", photographer: "Photographer",
    guest: "Guest", hotel: "Hotel", room: "Room Number", items: "Items", total: "Total", paid: "Paid", remaining: "Remaining",
    note: "Note", scan: "SCANNEN FUR GALERIE", validity: "Gultig fur 30 Tage",
    enjoy: "*** GENIESSEN SIE IHRE ERINNERUNGEN! ***", supportProblems: "Bei Problemen oder Fragen:",
    supportQrLabel: "SUPPORT-LINK SCANNEN", orWhatsApp: "Oder per WhatsApp & Viber:",
    noQr: "No QR Code", custPhone: "Telefon", delivTime: "Lieferzeit",
    delivLoc: "Lieferort", today: "Heute", tomorrow: "Morgen",
    emailPrinted: "E-Mail gedruckt", yes: "Ja", no: "Nein"
  },
  ru: {
    date: "Date", time: "Time", boat: "Boat", photographer: "Photographer",
    guest: "Guest", hotel: "Hotel", room: "Room Number", items: "Items", total: "Total", paid: "Paid", remaining: "Remaining",
    note: "Note", scan: "SKANIRUYTE DLYA GALEREI", validity: "Deystvitelno 30 dney",
    enjoy: "*** PRIYATNYH VOSPOMINANIY! ***", supportProblems: "Pri problemah ili voprosah:",
    supportQrLabel: "SKANIRUYTE DLYA PODDERZHKI", orWhatsApp: "Ili cherez WhatsApp i Viber:",
    noQr: "No QR Code", custPhone: "Telefon", delivTime: "Vremya dostavki",
    delivLoc: "Mesto dostavki", today: "Segodnya", tomorrow: "Zavtra",
    emailPrinted: "Email naпечатан", yes: "Da", no: "Net"
  },
  fr: {
    date: "Date", time: "Time", boat: "Boat", photographer: "Photographer",
    guest: "Guest", hotel: "Hotel", room: "Room Number", items: "Items", total: "Total", paid: "Paye", remaining: "Remaining",
    note: "Note", scan: "SCANNER POUR LA GALERIE", validity: "Valable 30 jours",
    enjoy: "*** PROFITEZ DE VOS SOUVENIRS! ***", supportProblems: "En cas de probleme ou question:",
    supportQrLabel: "SCANNER LE LIEN SUPPORT", orWhatsApp: "Ou via WhatsApp & Viber:",
    noQr: "No QR Code", custPhone: "Telephone", delivTime: "Heure de livraison",
    delivLoc: "Lieu de livraison", today: "Aujourd'hui", tomorrow: "Demain",
    emailPrinted: "E-mail imprime", yes: "Oui", no: "Non"
  },
  it: {
    date: "Data", time: "Ora", boat: "Barca", photographer: "Fotografo",
    guest: "Ospite", hotel: "Hotel", room: "Numero Camera", items: "Articoli", total: "Totale", paid: "Pagato", remaining: "Rimanente",
    note: "Nota", scan: "SCANSIONA PER LA GALLERIA", validity: "Valido per 30 giorni",
    enjoy: "*** GODITI I TUOI RICORDI! ***", supportProblems: "Per problemi o richieste:",
    supportQrLabel: "SCANSIONA LINK DI SUPPORTO", orWhatsApp: "Oppure via WhatsApp & Viber:",
    noQr: "Nessun codice QR", custPhone: "Telefono", delivTime: "Orario consegna",
    delivLoc: "Luogo consegna", today: "Oggi", tomorrow: "Domani",
    emailPrinted: "Email stampata", yes: "Si", no: "No"
  },
  cs: {
    date: "Date", time: "Time", boat: "Boat", photographer: "Photographer",
    guest: "Guest", hotel: "Hotel", room: "Room Number", items: "Items", total: "Total", paid: "Paid", remaining: "Remaining",
    note: "Note", scan: "SKENUJTE PRO GALERII", validity: "Platnost 30 dni",
    enjoy: "*** UZIJTE SI SVE VZPOMINKY! ***", supportProblems: "V pripade problemu ci dotazu:",
    supportQrLabel: "SKENUJTE ODKAZ PODPORY", orWhatsApp: "Nebo pres WhatsApp & Viber:",
    noQr: "No QR Code", custPhone: "Telefon", delivTime: "Cas doruceni",
    delivLoc: "Misto doruceni", today: "Dnes", tomorrow: "Zitra",
    emailPrinted: "E-mail vytisten", yes: "Ano", no: "Ne"
  },
  pl: {
    date: "Date", time: "Time", boat: "Boat", photographer: "Photographer",
    guest: "Guest", hotel: "Hotel", room: "Room Number", items: "Items", total: "Total", paid: "Paid", remaining: "Remaining",
    note: "Note", scan: "SKANUJ DLA GALERII", validity: "Wazne przez 30 dni",
    enjoy: "*** CIESZ SIE WSPOMNIENIAMI! ***", supportProblems: "W razie problemow lub pytan:",
    supportQrLabel: "SKANUJ LINK WSPARCIA", orWhatsApp: "Lub przez WhatsApp & Viber:",
    noQr: "No QR Code", custPhone: "Telefon", delivTime: "Czas dostawy",
    delivLoc: "Miejsce dostawy", today: "Dzisiaj", tomorrow: "Jutro",
    emailPrinted: "E-mail wydrukowany", yes: "Tak", no: "Nie"
  },
  ro: {
    date: "Date", time: "Time", boat: "Boat", photographer: "Photographer",
    guest: "Guest", hotel: "Hotel", room: "Room Number", items: "Items", total: "Total", paid: "Paid", remaining: "Remaining",
    note: "Note", scan: "SCANEAZA PENTRU GALERIE", validity: "VALABIL 30 DE ZILE",
    enjoy: "*** BUCURATI-VA DE AMINTIRI! ***", supportProblems: "Pentru probleme sau intrebari:",
    supportQrLabel: "SCANEAZA LINKUL DE SUPORT", orWhatsApp: "Sau prin WhatsApp & Viber:",
    noQr: "No QR Code", custPhone: "Telefon", delivTime: "Delivery Time",
    delivLoc: "Delivery Location", today: "Today", tomorrow: "Tomorrow",
    emailPrinted: "E-mail tiparit", yes: "Da", no: "Nu"
  },
  hu: {
    date: "Date", time: "Time", boat: "Boat", photographer: "Photographer",
    guest: "Guest", hotel: "Hotel", room: "Room Number", items: "Items", total: "Total", paid: "Paid", remaining: "Remaining",
    note: "Note", scan: "BEOLVASAS A GALERIAHOZ", validity: "Ervenyes 30 napig",
    enjoy: "*** ELVEZZE AZ EMLEKEIT! ***", supportProblems: "Problema vagy kerdes eseten:",
    supportQrLabel: "BEOLVASAS A TAMOGATASHOZ", orWhatsApp: "Vagy WhatsApp & Viber:",
    noQr: "No QR Code", custPhone: "Telefon", delivTime: "Kezbesitesi ido",
    delivLoc: "Kezbesitesi hely", today: "Ma", tomorrow: "Holnap",
    emailPrinted: "E-mail kinyomtatva", yes: "Igen", no: "Nem"
  },
  ar: {
    date: "التاريخ", time: "الوقت", boat: "المركب", photographer: "المصور",
    guest: "العميل", hotel: "الفندق", room: "رقم الغرفة", items: "الأصناف", total: "الإجمالي", paid: "المدفوع", remaining: "المتبقي",
    note: "ملاحظة", scan: "امسح للكود", validity: "صالح لمدة 30 يوم",
    enjoy: "*** استمتعوا بذكرياتكم! ***", supportProblems: "في حال وجود أي مشكلة أو استفسار:",
    supportQrLabel: "امسح لرابط الدعم والمساعدة", orWhatsApp: "أو عبر واتساب وفايبر:",
    noQr: "لا يوجد كود", custPhone: "الهاتف", delivTime: "وقت التسليم",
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
  // Photos: No quantities
  if (ticket.numberOfPhotos > 0 || ticket.deliveryMethods?.photoOnly?.enabled || ticket.deliveryMethods?.photo?.enabled) {
    items.push('Photo');
  }
  // Video: No quantities
  if (ticket.hasVideo || ticket.deliveryMethods?.video?.enabled) {
    items.push('Video');
  }
  // Link: No quantities
  if (ticket.deliveryMethods?.link?.enabled) {
    items.push('Link');
  }

  // Physical deliverable items with quantities
  if (ticket.deliveryMethods?.usb?.enabled) {
    const qty = Number(ticket.deliveryMethods.usb.quantity) || 1;
    items.push(`USB (${qty})`);
  }
  if (ticket.deliveryMethods?.cd?.enabled) {
    const qty = Number(ticket.deliveryMethods.cd.quantity) || 1;
    items.push(`CD (${qty})`);
  }
  if (ticket.photoBook || ticket.deliveryMethods?.photoBook?.enabled) {
    const qty = Number(ticket.deliveryMethods?.photoBook?.quantity) || 1;
    items.push(`Book (${qty})`);
  }
  if (ticket.deliveryMethods?.edit?.enabled) {
    const qty = Number(ticket.deliveryMethods.edit.quantity) || 1;
    items.push(`Edit (${qty})`);
  }
  if (ticket.bigFrame || ticket.deliveryMethods?.bigFrame?.enabled) {
    const qty = Number(ticket.deliveryMethods?.bigFrame?.quantity) || 1;
    items.push(`L.Frame (${qty})`);
  }
  if (ticket.smallFrame || ticket.deliveryMethods?.smallFrame?.enabled) {
    const qty = Number(ticket.deliveryMethods?.smallFrame?.quantity) || 1;
    items.push(`S.Frame (${qty})`);
  }
  if (ticket.deliveryMethods?.mug?.enabled) {
    const qty = Number(ticket.deliveryMethods.mug.quantity) || 1;
    items.push(`Mug (${qty})`);
  }
  if (ticket.deliveryMethods?.print?.enabled) {
    const qty = Number(ticket.deliveryMethods.print.quantity) || 1;
    items.push(`Print (${qty})`);
  }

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
    qrcode: (url, size = 8) => {
      const qrcodeData = Buffer.from(url);
      const store_len = qrcodeData.length + 3;
      const pL = Math.floor(store_len % 256);
      const pH = Math.floor(store_len / 256);

      return Buffer.concat([
        Buffer.from([0x1d, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00]), // Model 2
        Buffer.from([0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, size]), // Module Size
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
    const t = { ...defaultLabels, ...tLang };
    const chunks = [];
    const append = (...buffers) => chunks.push(...buffers);

    append(cmd.init());
    append(cmd.enableArabic());

    // ── HEADER: Bold text header (fast — no raster bitmap delay) ──
    append(cmd.alignCenter());
    append(cmd.bold(true));
    append(cmd.text('*** SHARKS GROUP ***'));
    append(cmd.bold(false));
    append(cmd.text('Hurghada Photography Services'));
    append(cmd.feed(1));

    // ── HEADER: Separator ──
    append(cmd.text('--------------------------------'));

    // ── TOP DETAILS: 2 per row without titles ──
    append(cmd.alignLeft());
    const dateStr = formatDate(ticket.day, ticket.month, ticket.year);

    // Extract trip time: prefer ticket.tripTime, then ticket.trip.tripDate ISO string
    const rawTripTime = ticket.tripTime
      || (ticket.trip?.tripDate ? ticket.trip.tripDate : null);
    const timeStr = formatTime(rawTripTime);
    append(cmd.textLR(dateStr, timeStr));

    // Leader only (prefer tripLeader, trip.leaderId, or first populated photographer)
    const extractPName = (p) => {
      if (!p) return null;
      if (typeof p === 'string') {
        return p.match(/^[0-9a-fA-F]{24}$/) ? null : p;
      }
      return p.nickName
        || p.fullName
        || (p.firstName && p.lastName ? `${p.firstName} ${p.lastName}` : p.firstName)
        || (p.name ? (typeof p.name === 'object' ? p.name.ar || p.name.en : p.name) : null)
        || p.username
        || null;
    };

    let leaderName = extractPName(ticket.tripLeader) || extractPName(ticket.trip?.leaderId);

    if (!leaderName && Array.isArray(ticket.trip?.photographers)) {
      for (const p of ticket.trip.photographers) {
        const n = extractPName(p);
        if (n) { leaderName = n; break; }
      }
    }

    if (!leaderName && Array.isArray(ticket.photographers)) {
      for (const p of ticket.photographers) {
        const n = extractPName(p);
        if (n) { leaderName = n; break; }
      }
    }

    if (!leaderName && ticket.photographer) {
      leaderName = extractPName(ticket.photographer);
    }

    leaderName = leaderName || '-';

    // Extract boat name: prefer ticket.boat.name, then ticket.trip.boatId / submarineId / speedId
    const boatName = ticket.boat?.name
      || ticket.trip?.boatId?.name
      || ticket.trip?.submarineId?.name
      || ticket.trip?.speedId?.name
      || ticket.trip?.supplierId?.name
      || ticket.boatName
      || '-';

    append(cmd.textLR(boatName, leaderName));


    append(cmd.text('--------------------------------'));
    const guestName = ticket.clientName || ticket.customerName;
    const guestPhone = ticket.clientPhone || ticket.customerPhone;
    const guestEmail = ticket.clientEmail || ticket.customerEmail;
    
    let hotelName = '';
    if (ticket.isPrivateAddress && ticket.deliveryLocation) {
      hotelName = ticket.deliveryLocation;
    } else if (typeof ticket.hotel === 'string' && ticket.hotel.trim()) {
      hotelName = ticket.hotel;
    } else if (ticket.hotel && typeof ticket.hotel === 'object') {
      if (typeof ticket.hotel.name === 'string') hotelName = ticket.hotel.name;
      else if (typeof ticket.hotel.name === 'object') hotelName = ticket.hotel.name.en || ticket.hotel.name.ar || '';
      else if (ticket.hotel.hotelName) hotelName = ticket.hotel.hotelName;
    } else if (ticket.hotelName) {
      hotelName = ticket.hotelName;
    } else if (ticket.deliveryLocation) {
      hotelName = ticket.deliveryLocation;
    }

    if (guestName) append(cmd.textLR(`${t.guest}:`, guestName));
    if (guestPhone) append(cmd.textLR(`${t.custPhone}:`, guestPhone));
    if (guestEmail) append(cmd.textLR(`Email:`, guestEmail));
    if (hotelName) append(cmd.textLR(`${t.hotel}:`, hotelName));
    if (ticket.roomNumber) append(cmd.textLR(`${t.room}:`, ticket.roomNumber));

    const dm = ticket.deliveryMethods || {};
    const hasPhysicalDeliverables = Boolean(
      dm.usb?.enabled ||
      dm.cd?.enabled ||
      ticket.photoBook || dm.photoBook?.enabled ||
      ticket.bigFrame || dm.bigFrame?.enabled ||
      ticket.smallFrame || dm.smallFrame?.enabled ||
      dm.mug?.enabled ||
      dm.print?.enabled
    );
    const numPrice = Number(ticket.price) || 0;
    const numPaid = Number(ticket.paid) || 0;
    const effectiveRest = ticket.restReceived === true
      ? 0
      : (ticket.rest !== undefined && ticket.rest !== null
        ? Number(ticket.rest)
        : Math.max(0, numPrice - numPaid));
    const hideDeliveryInfo = effectiveRest <= 0 && !hasPhysicalDeliverables;

    if (!hideDeliveryInfo && ticket.deliveryTime) {
      const dTime = (ticket.deliveryDate === 'tomorrow' ? `${t.tomorrow} ` : '') + formatTime(ticket.deliveryTime);
      append(cmd.textLR(`${t.delivTime}:`, dTime));
    }
    if (!hideDeliveryInfo && ticket.deliveryLocation) {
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
      append(cmd.qrcode(galleryUrl, 8));
      append(cmd.feed(1));
      append(cmd.text(`[ ${ticket.serialNumber} ]`));
    } else {
      append(cmd.text(t.noQr));
    }

    append(cmd.feed(1));
    append(cmd.text(t.validity));
    append(cmd.feed(1));

    // ── SUPPORT & PROBLEMS SECTION ──
    append(cmd.text('--------------------------------'));
    append(cmd.text(t.supportProblems));
    append(cmd.text(t.supportQrLabel));
    append(cmd.feed(1));
    const supportLang = translations[lang] ? lang : 'en';
    const supportUrl = `${GALLERY_BASE_URL}/${supportLang}/support`;
    append(cmd.qrcode(supportUrl, 5)); // 30% smaller
    append(cmd.feed(1));
    append(cmd.text(t.orWhatsApp));
    append(cmd.text('+20 12 833 66 260'));

    // ── FOOTER: Enjoy ──
    append(cmd.text('--------------------------------'));
    append(cmd.text(t.enjoy));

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

        const chunkSize = 180;
        for (let i = 0; i < data.length; i += chunkSize) {
          const chunk = data.slice(i, i + chunkSize);
          if (target.withResponse) {
            await device.writeCharacteristicWithResponseForService(target.serviceUUID, target.charUUID, chunk.toString('base64'));
          } else {
            await device.writeCharacteristicWithoutResponseForService(target.serviceUUID, target.charUUID, chunk.toString('base64'));
            // 4ms pacing delay ensures high speed (1.5-2.5s print) while keeping older thermal printer buffer safe
            await new Promise((resolve) => setTimeout(resolve, 4));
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
