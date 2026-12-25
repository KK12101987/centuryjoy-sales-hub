/**
 * Common formatting utilities across Financial (L2), Telephony (Productivity), and QA Audits
 */

// Format numbers in Indian Locale (en-IN)
export const nf = new Intl.NumberFormat('en-IN');

// Format Currency in INR
export const formatINR = (val) => {
  if (val == null || isNaN(val)) return '₹0';
  const num = Number(val);
  if (Math.abs(num) >= 10000000) {
    return `₹${(num / 10000000).toFixed(2)} Cr`;
  }
  if (Math.abs(num) >= 100000) {
    return `₹${(num / 100000).toFixed(2)} L`;
  }
  return `₹${nf.format(Math.round(num))}`;
};

// Pad 2 digits
const p2 = (n) => String(n).padStart(2, '0');

// Format Duration in Seconds to HH:MM:SS or MM:SS
export const fmtDuration = (seconds) => {
  if (seconds == null || isNaN(seconds)) return '00:00';
  const s = Math.round(seconds);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${p2(hrs)}:${p2(mins)}:${p2(secs)}`;
  }
  return `${p2(mins)}:${p2(secs)}`;
};

// Rewrite private Deepijatel LAN IP to public HTTPS domain
export const normalizeRecordingUrl = (rawUrl) => {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  return s.replace(/^https?:\/\/172\.21\.21\.132\//i, 'https://centuryply.deepijatel.in/');
};

// Route Deepijatel .WAV URLs through authenticated inline audio proxy so browsers play instead of downloading
export const resolveAudioPlaybackUrl = (rawUrl) => {
  const normalized = normalizeRecordingUrl(rawUrl);
  if (!normalized) return '';
  if (/^https:\/\/centuryply\.deepijatel\.in\/calls\/.+\.wav$/i.test(normalized)) {
    return `/api/audio-proxy?url=${encodeURIComponent(normalized)}`;
  }
  return normalized;
};

// Canonicalize Pod / Team name variants (e.g. Catalyst-I / CATALYST I -> Catlyst-I)
export const normalizeTeamName = (raw) => {
  const s = String(raw || '').trim();
  if (!s) return 'Other';
  if (/^cat(?:a|ly|aly)?st[\s\-_]*(?:ii|2)$/i.test(s)) return 'Catlyst-II';
  if (/^cat(?:a|ly|aly)?st[\s\-_]*(?:i|1)$/i.test(s)) return 'Catlyst-I';
  if (/^unity[\s\-_]*(?:ii|2)$/i.test(s)) return 'Unity-II';
  if (/^unity[\s\-_]*(?:i|1)$/i.test(s)) return 'Unity-I';
  if (/^soar\s*zone[\s\-_]*(?:ii|2)$/i.test(s)) return 'SoarZone-II';
  if (/^soar\s*zone[\s\-_]*(?:i|1)$/i.test(s)) return 'SoarZone-I';
  if (/^zenith(?:\s*pod)?$/i.test(s)) return 'Zenith Pod';
  return s;
};
