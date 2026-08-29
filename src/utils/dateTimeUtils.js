/**
 * Utilities to safely parse and format Trip dates and times without timezone offsets/drift.
 */

/**
 * Parses a trip date string (e.g. "2026-08-29T09:00:00.000Z", "2026-08-29T09:00", or "2026-08-29")
 * into local Date components { dateStr: 'YYYY-MM-DD', timeStr: 'HH:mm', dateObj: Date }.
 * 
 * Guarantees that if a user created a trip with local date '2026-08-29' and time '09:00',
 * it returns dateStr='2026-08-29' and timeStr='09:00' without shifting hours back or forward.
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

  // If raw is an ISO or string like "2026-08-29T09:00:00" or "2026-08-29T09:00"
  if (typeof raw === 'string') {
    const parts = raw.split('T');
    const datePart = parts[0] || '';
    let timePart = parts[1] ? parts[1].substring(0, 5) : '';

    // If there is no T, but space separator e.g. "2026-08-29 09:00"
    if (!timePart && raw.includes(' ')) {
      const spaceParts = raw.split(' ');
      timePart = spaceParts[1] ? spaceParts[1].substring(0, 5) : '';
    }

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

  // If it's already a Date instance
  if (raw instanceof Date && !isNaN(raw.getTime())) {
    return {
      dateStr: formatLocalDate(raw),
      timeStr: formatLocalTime(raw),
      dateObj: raw
    };
  }

  const now = new Date();
  return {
    dateStr: formatLocalDate(now),
    timeStr: '',
    dateObj: now
  };
};

/**
 * Format a Date object into local "YYYY-MM-DD"
 */
export const formatLocalDate = (d) => {
  if (!d || isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

/**
 * Format a Date object into local "HH:mm" (24-hour)
 */
export const formatLocalTime = (d) => {
  if (!d || isNaN(d.getTime())) return '';
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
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
