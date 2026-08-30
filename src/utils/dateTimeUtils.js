/**
 * Utilities to safely parse and format Trip dates and times without timezone offsets/drift.
 */

/**
 * Formats a Date object into local "YYYY-MM-DD"
 */
export const formatLocalDate = (d) => {
  if (!d || isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

/**
 * Formats a Date object into local "HH:mm" (24-hour)
 */
export const formatLocalTime = (d) => {
  if (!d || isNaN(d.getTime())) return '';
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
};

/**
 * Formats a 24-hour time "HH:mm" or Date object into 12-hour format with AM/PM (e.g., "09:00 ص" or "02:30 م").
 */
export const formatTime12h = (timeInput, isArabic = true) => {
  if (!timeInput) return '';

  let hours = 0;
  let minutes = 0;

  if (typeof timeInput === 'string') {
    // If it's full ISO or date-time string
    if (timeInput.includes('T') || timeInput.includes('-')) {
      const parsed = parseTripDateTime(timeInput);
      if (!parsed.timeStr) return '';
      const [h, m] = parsed.timeStr.split(':').map(Number);
      hours = isNaN(h) ? 0 : h;
      minutes = isNaN(m) ? 0 : m;
    } else if (timeInput.includes(':')) {
      const [h, m] = timeInput.split(':').map(Number);
      hours = isNaN(h) ? 0 : h;
      minutes = isNaN(m) ? 0 : m;
    } else {
      return timeInput;
    }
  } else if (timeInput instanceof Date && !isNaN(timeInput.getTime())) {
    hours = timeInput.getHours();
    minutes = timeInput.getMinutes();
  } else {
    return '';
  }

  const period = hours >= 12 ? (isArabic ? 'م' : 'PM') : (isArabic ? 'ص' : 'AM');
  const displayHours = hours % 12 === 0 ? 12 : hours % 12;
  const formattedHours = String(displayHours).padStart(2, '0');
  const formattedMinutes = String(minutes).padStart(2, '0');

  return `${formattedHours}:${formattedMinutes} ${period}`;
};

/**
 * Parses a trip date string (e.g. "2026-08-29T09:00:00.000Z", "2026-08-29T09:00", or "2026-08-29")
 * into local Date components { dateStr: 'YYYY-MM-DD', timeStr: 'HH:mm', dateObj: Date }.
 * 
 * Accurately translates UTC/ISO timestamps from the server into local device time,
 * while preserving explicit local inputs.
 */
export const parseTripDateTime = (raw) => {
  if (!raw) {
    const now = new Date();
    return {
      dateStr: formatLocalDate(now),
      timeStr: '',
      dateObj: now
    };
  }

  // If it's already a Date instance
  if (raw instanceof Date && !isNaN(raw.getTime())) {
    return {
      dateStr: formatLocalDate(raw),
      timeStr: formatLocalTime(raw),
      dateObj: raw
    };
  }

  if (typeof raw === 'string') {
    const trimmed = raw.trim();

    // Check if it's an ISO timestamp with Z or timezone offset (e.g. "2026-08-31T06:00:00.000Z")
    if (trimmed.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(trimmed)) {
      const dateObj = new Date(trimmed);
      if (!isNaN(dateObj.getTime())) {
        return {
          dateStr: formatLocalDate(dateObj),
          timeStr: formatLocalTime(dateObj),
          dateObj
        };
      }
    }

    // Check if it's a standard "YYYY-MM-DDTHH:mm" without timezone (local datetime format)
    if (trimmed.includes('T') || trimmed.includes(' ')) {
      const separator = trimmed.includes('T') ? 'T' : ' ';
      const parts = trimmed.split(separator);
      const datePart = parts[0] || '';
      let timePart = parts[1] ? parts[1].substring(0, 5) : '';

      const [year, month, day] = datePart.split('-').map(Number);
      let hour = 9;
      let minute = 0;

      if (timePart) {
        const [h, m] = timePart.split(':').map(Number);
        if (!isNaN(h)) hour = h;
        if (!isNaN(m)) minute = m;
      }

      const dateObj = new Date(
        year || new Date().getFullYear(),
        (month ? month - 1 : new Date().getMonth()),
        day || new Date().getDate(),
        hour,
        minute
      );

      return {
        dateStr: datePart || formatLocalDate(dateObj),
        timeStr: timePart || '',
        dateObj
      };
    }

    // Just a date string "YYYY-MM-DD"
    if (trimmed.includes('-')) {
      const [year, month, day] = trimmed.split('-').map(Number);
      const dateObj = new Date(
        year || new Date().getFullYear(),
        (month ? month - 1 : new Date().getMonth()),
        day || new Date().getDate(),
        9,
        0
      );
      return {
        dateStr: trimmed,
        timeStr: '',
        dateObj
      };
    }
  }

  const now = new Date();
  return {
    dateStr: formatLocalDate(now),
    timeStr: '',
    dateObj: now
  };
};

/**
 * Formats a trip date for display with local date and 12-hour AM/PM time:
 * e.g., "31/08/2026 (09:00 ص)"
 */
export const formatTripDateTimeDisplay = (rawDate, isArabic = true) => {
  if (!rawDate) return 'غ/م';
  try {
    const parsed = parseTripDateTime(rawDate);
    if (!parsed.dateStr) return String(rawDate);

    const [y, m, d] = parsed.dateStr.split('-');
    const datePart = `${d}/${m}/${y}`;

    if (parsed.timeStr) {
      const formattedTime = formatTime12h(parsed.timeStr, isArabic);
      return `${datePart} (${formattedTime})`;
    }
    return datePart;
  } catch {
    return String(rawDate);
  }
};

/**
 * Combines dateStr ("YYYY-MM-DD") and timeStr ("HH:mm") into a standardized format for backend.
 */
export const combineTripDateTime = (dateStr, timeStr) => {
  if (!dateStr) return null;
  if (timeStr && timeStr.trim()) {
    return `${dateStr.trim()}T${timeStr.trim()}`;
  }
  return `${dateStr.trim()}T00:00`;
};
