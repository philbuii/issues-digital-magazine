/**
 * Who runs Issues: shown in the legal notice and the privacy policy (English and German).
 *
 * TODO(Philip): replace every [PLACEHOLDER] with your real details before launch.
 * German law (§ 5 DDG) needs a postal address where you can be reached (no P.O. box)
 * and a fast way to contact you (email is enough).
 */
export const OPERATOR = {
  name: '[VORNAME NACHNAME]',
  street: '[STRASSE HAUSNUMMER]',
  city: '[PLZ ORT]',
  country: 'Deutschland',
  email: '[E-MAIL-ADRESSE]',
} as const

/** Date the privacy policy was last changed. Update both with every change to the text. */
export const PRIVACY_POLICY_DATE = '28. November 2026'
export const PRIVACY_POLICY_DATE_EN = '28 November 2026'

/** True while the operator details still contain placeholders. */
export function hasPlaceholders(operator: Readonly<Record<string, string>> = OPERATOR): boolean {
  return Object.values(operator).some((value) => /\[[A-ZÄÖÜ -]+\]/.test(value))
}
