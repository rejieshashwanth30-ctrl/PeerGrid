import { DEFAULT_INSTITUTION } from '../config/institution.ts';

const LOCAL_PART_REGEX = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i;
const DOMAIN_PART_REGEX = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i;

export const ALLOWED_EMAIL_DOMAIN = DEFAULT_INSTITUTION.emailDomain.toLowerCase();

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function parseNormalizedEmail(
  email: string,
): { normalized: string; localPart: string; domainPart: string } | null {
  const normalized = normalizeEmail(email);
  const parts = normalized.split('@');
  if (parts.length !== 2) return null;

  const [localPart, domainPart] = parts;
  if (!localPart || !domainPart) return null;
  if (!LOCAL_PART_REGEX.test(localPart)) return null;
  if (localPart.startsWith('.') || localPart.endsWith('.') || localPart.includes('..')) {
    return null;
  }
  if (!DOMAIN_PART_REGEX.test(domainPart)) return null;

  return { normalized, localPart, domainPart };
}

export function isValidEmailFormat(email: string): boolean {
  return parseNormalizedEmail(email) !== null;
}

export function isAllowedInstitutionEmail(
  email: string,
  allowedDomain: string = ALLOWED_EMAIL_DOMAIN,
): boolean {
  const parsed = parseNormalizedEmail(email);
  if (!parsed) return false;
  return parsed.domainPart === allowedDomain.trim().toLowerCase();
}
