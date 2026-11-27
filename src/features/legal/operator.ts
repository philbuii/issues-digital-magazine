/**
 * Who runs Issues: shown in the Impressum and the Datenschutzerklärung.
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

/** Date the privacy policy was last changed. Update it with every change to the text. */
export const PRIVACY_POLICY_DATE = '28. November 2026'

/** True while the operator details still contain placeholders. */
export function hasPlaceholders(operator: Readonly<Record<string, string>> = OPERATOR): boolean {
  return Object.values(operator).some((value) => /\[[A-ZÄÖÜ -]+\]/.test(value))
}
