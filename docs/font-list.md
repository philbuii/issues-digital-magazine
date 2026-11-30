# Font-Liste für den Editor

Philips kuratierte Font-Auswahl für den Magazin-Editor. Umgesetzt in `src/lib/fonts.ts`
(`FONTS`); neue Fonts dort und hier eintragen, dann `npm run fonts:fetch`. Fonts der
ersten Editor-Liste sind dort als `retired` markiert: nicht mehr in der Auswahl, aber
weiter ladbar für Seiten, die sie schon benutzen.

Anforderungen an jeden Font:

- Lizenz erlaubt Web-Nutzung und Einbettung ins PDF (z. B. SIL OFL)
- selbst gehostet (DSGVO: kein Laden von Google- oder anderen Fremdservern)
- statische (nicht variable) Dateien für den Druck-PDF-Export

Legende: ✅ geprüft, 🔧 nur als variable Datei verfügbar, statische Schnitte erzeugen wir
beim Einbau selbst (mit fontTools, die OFL erlaubt das), ⚠️ Einschränkung, ❓ wartet auf
Philips Entscheidung

Quellen: Geist aus dem npm-Paket `geist` 1.9.2 (Vercel), alle anderen aus Google Fonts
(`github.com/google/fonts`). Alle Fonts unten stehen unter der SIL Open Font License 1.1, außer Ubuntu (Ubuntu Font Licence 1.0).

## Sans

| Font                                   | Schnitte                                 | Status                                                                                  |
| -------------------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------- |
| Geist                                  | 100–900, mit Kursiv                      | ✅                                                                                      |
| Inter                                  | 100–900, mit Kursiv                      | 🔧                                                                                      |
| Roboto                                 | 100–900, mit Kursiv                      | 🔧                                                                                      |
| Noto Sans                              | 100–900, mit Kursiv                      | 🔧                                                                                      |
| Noto Sans Display                      | 100–900, mit Kursiv                      | 🔧                                                                                      |
| Smooch Sans                            | 100–900, kein Kursiv                     | 🔧                                                                                      |
| M PLUS U                               | 100–900, kein Kursiv                     | 🔧 große Datei (japanische Zeichen)                                                     |
| Google Sans Flex                       | 100–900, kein Kursiv                     | 🔧 Flex-Font: Breite/Rundung etc. sind im Druck nur als feste Varianten möglich         |
| Roboto Flex                            | 100–900, kein Kursiv                     | 🔧 Flex-Font: Breite/Rundung etc. sind im Druck nur als feste Varianten möglich         |
| Onest                                  | 100–900, kein Kursiv                     | 🔧                                                                                      |
| Hanken Grotesk                         | 100–900, mit Kursiv                      | 🔧                                                                                      |
| Oxygen                                 | Light, Regular, Bold                     | ✅                                                                                      |
| Montserrat                             | 100–900, mit Kursiv                      | 🔧                                                                                      |
| Nunito                                 | 200–1000, mit Kursiv                     | 🔧                                                                                      |
| Rubik                                  | 300–900, mit Kursiv                      | 🔧                                                                                      |
| Plus Jakarta Sans                      | 200–800, mit Kursiv                      | 🔧                                                                                      |
| Ubuntu                                 | Light, Regular, Medium, Bold, mit Kursiv | ✅ Ubuntu Font Licence statt OFL, erlaubt ebenfalls kommerzielle Nutzung und Einbettung |
| Mulish                                 | 200–1000, mit Kursiv                     | 🔧                                                                                      |
| Saira                                  | 100–900, mit Kursiv                      | 🔧 (auch schmal/breit möglich)                                                          |
| Be Vietnam Pro                         | 100–900, mit Kursiv                      | ✅                                                                                      |
| Noto Sans JP (Japanisch)               | 100–900, kein Kursiv                     | 🔧 CJK, große Datei, wird in Häppchen geladen                                           |
| Noto Sans KR (Koreanisch)              | 100–900, kein Kursiv                     | 🔧 CJK, große Datei, wird in Häppchen geladen                                           |
| Noto Sans SC (Chinesisch vereinfacht)  | 100–900, kein Kursiv                     | 🔧 CJK, große Datei, wird in Häppchen geladen                                           |
| Noto Sans TC (Chinesisch traditionell) | 100–900, kein Kursiv                     | 🔧 CJK, große Datei, wird in Häppchen geladen                                           |

## Serif

| Font                                    | Schnitte              | Status                                                     |
| --------------------------------------- | --------------------- | ---------------------------------------------------------- |
| Geist Serif                             | Regular               | ⚠️ kein echtes Bold/Kursiv                                 |
| Geist Serif Heart                       | Regular               | ⚠️ kein echtes Bold/Kursiv                                 |
| Geist Serif Square                      | Regular               | ⚠️ kein echtes Bold/Kursiv                                 |
| Geist Serif Triangle                    | Regular               | ⚠️ kein echtes Bold/Kursiv                                 |
| Instrument Serif                        | Regular + Kursiv      | ⚠️ kein echtes Bold                                        |
| Old Standard TT                         | Regular, Kursiv, Bold | ✅                                                         |
| Redaction                               | Regular, Kursiv, Bold | ✅ (6 „zerfallene“ Varianten Redaction 10–100 möglich, ❓) |
| Noto Serif                              | 100–900, mit Kursiv   | 🔧                                                         |
| Noto Serif Display                      | 100–900, mit Kursiv   | 🔧                                                         |
| Noto Serif JP (Japanisch)               | 200–900, kein Kursiv  | 🔧 CJK, große Datei, wird in Häppchen geladen              |
| Noto Serif KR (Koreanisch)              | 200–900, kein Kursiv  | 🔧 CJK, große Datei, wird in Häppchen geladen              |
| Noto Serif SC (Chinesisch vereinfacht)  | 200–900, kein Kursiv  | 🔧 CJK, große Datei, wird in Häppchen geladen              |
| Noto Serif TC (Chinesisch traditionell) | 200–900, kein Kursiv  | 🔧 CJK, große Datei, wird in Häppchen geladen              |

## Display

| Font                       | Schnitte             | Status                                   |
| -------------------------- | -------------------- | ---------------------------------------- |
| Geist Pixel Square         | Regular              | ✅                                       |
| Geist Pixel Grid           | Regular              | ✅                                       |
| Geist Pixel Circle         | Regular              | ✅                                       |
| Geist Pixel Triangle       | Regular              | ✅                                       |
| Geist Pixel Line           | Regular              | ✅                                       |
| Bitcount                   | 100–900              | 🔧                                       |
| Bitcount Single            | 100–900              | 🔧                                       |
| Bitcount Grid Single       | 100–900              | 🔧                                       |
| Bitcount Grid Double       | 100–900              | 🔧                                       |
| Bitcount Prop Single       | 100–900              | 🔧                                       |
| Bitcount Prop Double       | 100–900              | 🔧                                       |
| Bitcount Ink (6 Varianten) | 100–900, Farbschrift | ❓ Farbschrift (COLRv1), im PDF unsicher |
| Bebas Neue                 | Regular              | ✅                                       |
| Anton                      | Regular              | ✅                                       |
| Archivo Black              | Regular              | ✅                                       |
| BBH Bogle                  | Regular              | ✅                                       |
| BBH Bartle                 | Regular              | ✅                                       |

## Handschrift

_noch leer_

## Mono

| Font            | Schnitte                  | Status |
| --------------- | ------------------------- | ------ |
| Geist Mono      | 100–900, mit Kursiv       | ✅     |
| DM Mono         | 300, 400, 500, mit Kursiv | ✅     |
| Space Mono      | Regular, Bold, mit Kursiv | ✅     |
| Source Code Pro | 200–900, mit Kursiv       | 🔧     |
| Roboto Mono     | 100–700, mit Kursiv       | 🔧     |
| Noto Sans Mono  | 100–900, kein Kursiv      | 🔧     |

## Pangram-Pangram-Alternativen

Kostenlose OFL-Fonts, die ähnlich wirken wie bekannte Pangram-Schriften. Alle aufgenommen
(in `src/lib/fonts.ts` in ihren Kategorien).

| Pangram-Original                | Kostenlose Alternative    | Kategorie | Schnitte   |
| ------------------------------- | ------------------------- | --------- | ---------- |
| Neue Montreal                   | Host Grotesk, Inter Tight | Sans      | mit Kursiv |
| PP Editorial New                | Young Serif               | Serif     | Regular    |
| PP Neue Machina / Monument Ext. | Unbounded                 | Display   | 400/700    |
| PP Mori                         | Instrument Sans           | Sans      | mit Kursiv |
| PP Object Sans                  | Outfit                    | Sans      | 400/700    |
| PP Right Grotesk                | Bricolage Grotesque       | Sans      | 400/700    |
| PP Formula (Condensed)          | Big Shoulders             | Display   | 400/700    |
| PP Eiko / PP Hatton             | Bodoni Moda               | Serif     | mit Kursiv |
| PP Fraktion Mono                | Martian Mono              | Mono      | 400/700    |

---------------------- | ------------------------------------------ |
| Neue Montreal | Host Grotesk, Inter Tight, Hanken Grotesk |
| PP Editorial New | Instrument Serif (schon drin), Young Serif |
| PP Neue Machina | Unbounded, Space Grotesk |
| Monument Extended | Unbounded, Syne |
| PP Mori | Instrument Sans, Funnel Sans |
| PP Object Sans | Outfit, Urbanist |
| PP Right Grotesk | Bricolage Grotesque, Familjen Grotesk |
| PP Formula (Condensed) | Big Shoulders Display, Anton (schon drin) |
| PP Eiko / PP Hatton | Bodoni Moda, Playfair Display |
| PP Fraktion Mono | Martian Mono, Fragment Mono |

---

Anzahl: 69 Fonts im Editor
