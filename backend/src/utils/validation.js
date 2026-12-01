function cleanString(value, maxLength = 255) {
  return String(value ?? '').trim().slice(0, maxLength);
}

/**
 * Normaliza WhatsApp para somente dígitos com DDI (assume 55 para números BR de 10-11 dígitos).
 */
function normalizeWhatsapp(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.length >= 10 && digits.length <= 11) {
    digits = `55${digits}`;
  }
  return digits;
}

function isValidWhatsapp(digits) {
  return /^\d{12,15}$/.test(digits);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

/**
 * Converte preço em reais ("49,90" ou 49.9) ou centavos para inteiro em centavos.
 */
function parsePriceCents(input) {
  if (typeof input === 'number' && Number.isFinite(input)) {
    const cents = Math.round(input * 100);
    return cents >= 0 ? cents : null;
  }
  const raw = String(input ?? '').trim();
  if (!raw) return null;

  // Aceita formatos como "1.299,90", "49,90", "49.90" ou "49"
  let normalized = raw.replace(/[R$\s]/g, '');
  if (normalized.includes(',') && normalized.includes('.')) {
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else if (normalized.includes(',')) {
    normalized = normalized.replace(',', '.');
  }
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) {
    return null;
  }
  return Math.round(num * 100);
}

function normalizeHexColor(color, fallback = '#16a34a') {
  const val = String(color || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(val) ? val.toLowerCase() : fallback;
}

function parseBoolean(value, defaultValue = true) {
  if (typeof value === 'boolean') return value;
  if (value === undefined || value === null || value === '') return defaultValue;
  const str = String(value).trim().toLowerCase();
  if (['1', 'true', 'on', 'yes', 'sim'].includes(str)) return true;
  if (['0', 'false', 'off', 'no', 'nao', 'não'].includes(str)) return false;
  return defaultValue;
}

module.exports = {
  cleanString,
  normalizeWhatsapp,
  isValidWhatsapp,
  isValidEmail,
  parsePriceCents,
  normalizeHexColor,
  parseBoolean,
};
