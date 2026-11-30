# Font-Liste für den Editor (in Arbeit)

Philips kuratierte Font-Auswahl für den Magazin-Editor. Wird nach und nach ergänzt und
ersetzt danach die Liste in `src/lib/fonts.ts`.

Anforderungen an jeden Font:

- Lizenz erlaubt Web-Nutzung und Einbettung ins PDF (z. B. SIL OFL)
- selbst gehostet (DSGVO: kein Laden von Google- oder anderen Fremdservern)
- statische (nicht variable) Dateien verfügbar, für den Druck-PDF-Export

Legende: ✅ geprüft, ⚠️ Einschränkung, ❌ nicht nutzbar

## Sans

| Font  | Schnitte                                                     | Quelle                    | Lizenz  | Status |
| ----- | ------------------------------------------------------------ | ------------------------- | ------- | ------ |
| Geist | 9 Gewichte (100–900), jeweils mit Kursiv, statisch vorhanden | Vercel, npm `geist` 1.9.2 | OFL 1.1 | ✅     |

## Serif

| Font                 | Schnitte | Quelle                    | Lizenz  | Status                                      |
| -------------------- | -------- | ------------------------- | ------- | ------------------------------------------- |
| Geist Serif          | Regular  | Vercel, npm `geist` 1.9.2 | OFL 1.1 | ⚠️ nur ein Gewicht, kein echtes Bold/Kursiv |
| Geist Serif Heart    | Regular  | Vercel, npm `geist` 1.9.2 | OFL 1.1 | ⚠️ nur ein Gewicht                          |
| Geist Serif Square   | Regular  | Vercel, npm `geist` 1.9.2 | OFL 1.1 | ⚠️ nur ein Gewicht                          |
| Geist Serif Triangle | Regular  | Vercel, npm `geist` 1.9.2 | OFL 1.1 | ⚠️ nur ein Gewicht                          |

## Display

| Font                 | Schnitte | Quelle                    | Lizenz  | Status |
| -------------------- | -------- | ------------------------- | ------- | ------ |
| Geist Pixel Square   | Regular  | Vercel, npm `geist` 1.9.2 | OFL 1.1 | ✅     |
| Geist Pixel Grid     | Regular  | Vercel, npm `geist` 1.9.2 | OFL 1.1 | ✅     |
| Geist Pixel Circle   | Regular  | Vercel, npm `geist` 1.9.2 | OFL 1.1 | ✅     |
| Geist Pixel Triangle | Regular  | Vercel, npm `geist` 1.9.2 | OFL 1.1 | ✅     |
| Geist Pixel Line     | Regular  | Vercel, npm `geist` 1.9.2 | OFL 1.1 | ✅     |

## Handschrift

_noch leer_

## Mono

| Font       | Schnitte                                                     | Quelle                    | Lizenz  | Status |
| ---------- | ------------------------------------------------------------ | ------------------------- | ------- | ------ |
| Geist Mono | 9 Gewichte (100–900), jeweils mit Kursiv, statisch vorhanden | Vercel, npm `geist` 1.9.2 | OFL 1.1 | ✅     |

---

Anzahl: 12 Fonts (Ziel ca. 30–50)
