export function normalizeE164Phone(raw) {
  if (!raw) return null;
  const cleaned = String(raw).trim().replace(/[\s\-().]/g, '');
  return /^\+[1-9]\d{6,14}$/.test(cleaned) ? cleaned : null;
}

export function selectPrimaryEmergencyContact(contacts = [], fallbackContact = null) {
  const valid = (contacts || []).filter((c) => normalizeE164Phone(c.phone));
  const preferred = valid.find((c) => c.priority) || valid[0];
  if (preferred) {
    return { ...preferred, phone: normalizeE164Phone(preferred.phone) };
  }
  if (fallbackContact && normalizeE164Phone(fallbackContact.phone)) {
    return {
      name: fallbackContact.name || 'Emergency Contact',
      phone: normalizeE164Phone(fallbackContact.phone),
      category: 'Family',
      priority: true
    };
  }
  return null;
}

export function buildSosMessage({ isTestMode, includeLocation, coords }) {
  const prefix = isTestMode ? '[TEST] ' : '';
  const body = `${prefix}I need help. Please contact me as soon as possible.`;
  if (includeLocation && coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
    return `${body}\nLocation: https://maps.google.com/?q=${coords.lat.toFixed(6)},${coords.lng.toFixed(6)}`;
  }
  return body;
}
