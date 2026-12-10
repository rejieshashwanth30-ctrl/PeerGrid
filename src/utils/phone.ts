/**
 * Normalizes phone numbers into E.164-like format (+91 for 10-digit Indian mobile numbers).
 * Returns null if the input does not contain enough valid digits.
 */
export function normalizePhoneNumber(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const hasLeadingPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return null;

  if (hasLeadingPlus) {
    if (digits.length < 10 || digits.length > 15) return null;
    return `+${digits}`;
  }

  // Indian 10-digit mobile number starting with 6-9
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `+91${digits}`;
  }

  // Indian 11-digit starting with 0 + 10 digits
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
    return `+91${digits.slice(1)}`;
  }

  // 12 digits starting with 91
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
    return `+${digits}`;
  }

  if (digits.length >= 10 && digits.length <= 15) {
    return `+${digits}`;
  }

  return null;
}

export function buildTelHref(raw?: string | null): string | null {
  const normalized = normalizePhoneNumber(raw);
  return normalized ? `tel:${normalized}` : null;
}

export function buildWhatsAppHref(raw?: string | null, presetMessage?: string): string | null {
  const normalized = normalizePhoneNumber(raw);
  if (!normalized) return null;
  const digitsOnly = normalized.replace(/^\+/, '');
  if (presetMessage && presetMessage.trim()) {
    return `https://wa.me/${digitsOnly}?text=${encodeURIComponent(presetMessage.trim())}`;
  }
  return `https://wa.me/${digitsOnly}`;
}
