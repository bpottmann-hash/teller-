# Teller 🥗

Ernährungs- und Fortschritts-App für den privaten Test (iPhone, als Web-App/PWA).
Arbeitstitel – der Name lässt sich jederzeit ändern.

## Funktionen (Version 0.1)

- **Erst-Analyse**: Ziel, Geschlecht, Alter, Größe, Gewicht, Tätigkeit, Alltagsbewegung, Sport, Tempo
- **Kalorien- und Makroziel**: Grundumsatz nach Mifflin-St Jeor × Aktivitätsfaktor (PAL), angepasst an das Ziel
- **Tagebuch**: 4 Mahlzeiten, Suche in Grundnahrungsmitteln + Open Food Facts, Barcode-Scanner, Schnell-Eintrag, „Zuletzt gegessen"
- **Rezepte**: 151 Rezepte (Frühstück, Klassiker light, High Protein, Meal Prep, vegetarisch/vegan, Snacks), skalierbar nach Portionen und Ziel-kcal
- **Fortschritt**: Gewichtsverlauf, Kalorien pro Woche, Serie, Erfolge
- **Wasser & Schritte** (Schritte vorerst manuell)
- Daten bleiben lokal auf dem Gerät, Backup per Export/Import

## Entwicklung

```bash
npm install
npm run dev            # lokaler Entwicklungsserver
npm test               # Tests für den Rechenkern
npm run build          # PWA bauen (Ordner dist/)
npm run build:preview  # alles in einer HTML-Datei (dist-preview/)
```

## Veröffentlichen (kostenlos über GitHub Pages)

1. Auf GitHub ein leeres Repository anlegen (z. B. `teller`).
2. Code hochladen (`git push`).
3. Im Repository: **Settings → Pages → Source: GitHub Actions**.
4. Nach jedem Push auf `main` baut GitHub die App automatisch. Adresse: `https://<benutzername>.github.io/teller/`

## Auf dem iPhone installieren

Adresse in **Safari** öffnen → Teilen-Symbol → **„Zum Home-Bildschirm"**.

## Aufbau

| Ordner | Inhalt |
|---|---|
| `src/lib/calc.ts` | Rechenkern (Grundumsatz, PAL, Ziel, Makros) – getestet in `calc.test.ts` |
| `src/data/ingredients.ts` | Grundnahrungsmittel mit Nährwerten je 100 g |
| `src/data/recipes.ts` | Rezepte; Nährwerte werden aus den Zutaten berechnet |
| `src/lib/off.ts` | Anbindung an Open Food Facts (Suche & Barcode) |
| `src/lib/store.ts` | Lokaler Speicher (später um Supabase-Sync erweiterbar) |
| `src/components/` | Screens |

## Konto, Sync & Apple Health (v0.2)

1. Kostenloses Projekt auf supabase.com anlegen (Region Frankfurt), unter *Authentication → Providers → Email* „Confirm email" ausschalten.
2. `supabase/schema.sql` im SQL Editor ausführen.
3. Project URL und anon/publishable key in `src/config.ts` eintragen.
4. In der App: Profil → Konto erstellen → „Apple Health verbinden" und der Anleitung für den Kurzbefehl folgen.

Hinweis: Kostenlose Supabase-Projekte pausieren nach 7 Tagen ohne Nutzung – dann einmal im Supabase-Dashboard auf „Restore" klicken.

## Fahrplan

- **v0.2** ✅ – schnellerer Scanner, Konto & Sync, Apple Health per Kurzbefehl, Bewegungsbonus
- **v0.3** ✅ – 271 Grundnahrungsmittel inkl. Getränke (ml), 151 Rezepte, bessere Suche
- **v0.4** ✅ – Eigene Lebensmittel (mit Barcode), Favoriten, Mahlzeit „wie gestern“
- **v0.5** ✅ – neues Design „Porzellan & Küchentisch“
- **v0.6** ✅ – Einträge bearbeiten, Rückgängig, Token nur gehasht, Konto löschen, Update-Hinweis (Migration: `supabase/migration-v0.6.sql`)
- **v0.7** ✅ – lernender Kalorienbedarf, Protein nach Zielgewicht, Gewicht aus Apple Health (Migration: `supabase/migration-v0.7.sql`)
- **v0.8** ✅ – eigene Rezeptfotos (Gerät + privater Supabase-Speicher), Ordner `src/assets/recipes/<rezept-id>.jpg` für feste Bilder (Migration: `supabase/migration-v0.8.sql`)
- **v0.9** – Wochenplan, Einkaufsliste, Allergene-Filter, Dunkelmodus
- **v0.4** – Rezeptfotos, Benachrichtigungen
