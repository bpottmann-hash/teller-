# Teller

Ernährungs- und Fortschritts-App für den privaten Test (iPhone, als Web-App/PWA).
Arbeitstitel – der Name lässt sich jederzeit ändern.

## Funktionen (Version 0.9)

- **Erst-Analyse**: Ziel, Geschlecht, Alter, Größe, Gewicht, Tätigkeit, Alltagsbewegung, Sport, Tempo
- **Kalorien- und Makroziel**: Grundumsatz nach Mifflin-St Jeor × Aktivitätsfaktor (PAL), angepasst an das Ziel; lernt aus echten Daten nach
- **Tagebuch**: 4 Mahlzeiten, Suche (eigene Favoriten und Grundnahrungsmittel zuerst, dann Rezepte und Open Food Facts), Barcode-Scanner, Schnell-Eintrag, Ein-Tipp-Knöpfe für Favoriten und Gewohnheiten, „wie gestern“
- **Rezepte**: 151 Rezepte, skalierbar nach Portionen und Ziel-kcal; generierte Bilder (Teller, Pfanne, Schüssel, Wrap …) oder eigene Fotos
- **Fortschritt**: Gewichtsverlauf, Kalorien pro Woche, echter Verbrauch, Serie, Erfolge
- **Wasser & Bewegung**: Gläser zählen, Schritte und aktive Energie aus Apple Health, Bewegungsbonus
- **Hell & dunkel**: folgt dem iPhone oder fest eingestellt
- Daten lokal auf dem Gerät; mit Konto zusätzlich in Supabase, Backup über das Teilen-Menü

## Entwicklung

```bash
npm install
npm run dev            # lokaler Entwicklungsserver
npm test               # Tests für Rechenkern, Sync-Zusammenführung, Ein-Tipp-Einträge, Daten
npm run build          # PWA bauen (Ordner dist/)
npm run test:e2e       # Klicktests im fertigen Build (Playwright, Chromium)
npm run build:preview  # alles in einer HTML-Datei (dist-preview/)
python3 scripts/make-splash.py   # Startbilder für den Home-Bildschirm neu erzeugen
```

Bei jedem Push auf `main` laufen in GitHub Actions: Tests → Build → Klicktests → Veröffentlichung.
Schlägt etwas fehl, bleibt die alte Version online.

## Veröffentlichen (kostenlos über GitHub Pages)

1. Auf GitHub ein leeres Repository anlegen.
2. Code hochladen (`git push`).
3. Im Repository: **Settings → Pages → Source: GitHub Actions**.
4. Nach jedem Push auf `main` baut GitHub die App automatisch.

## Auf dem iPhone installieren

Adresse in **Safari** öffnen → Teilen-Symbol → **„Zum Home-Bildschirm"**.

## Aufbau

| Ordner | Inhalt |
|---|---|
| `src/lib/calc.ts` | Rechenkern (Grundumsatz, PAL, Ziel, Makros, Bewegungsbonus) – getestet in `calc.test.ts` |
| `src/lib/adaptive.ts` | lernender Kalorienbedarf |
| `src/lib/quick.ts` | Ein-Tipp-Einträge unter den Mahlzeiten |
| `src/lib/sync.ts`, `merge.ts` | Konto & Sync (Supabase wird erst bei Bedarf geladen) |
| `src/lib/off.ts` | Open Food Facts (Suche & Barcode, zwischengespeichert und gedrosselt) |
| `src/lib/theme.ts` | Hell/Dunkel |
| `src/lib/errors.ts` | Fehlerprotokoll (Supabase-Tabelle `client_errors`) |
| `src/data/` | Grundnahrungsmittel und Rezepte |
| `src/components/PlateArt.tsx` | generierte Rezeptbilder |
| `src/index.css` | Designsystem (Farben hell/dunkel, Bausteine) |
| `tests/` | Klicktests |
| `supabase/` | Datenbank-Schema und Updates |

## Konto, Sync & Apple Health

1. Kostenloses Projekt auf supabase.com anlegen (Region Frankfurt), unter *Authentication → Providers → Email* „Confirm email" ausschalten.
2. `supabase/schema.sql` im SQL Editor ausführen. **Bestehendes Projekt aktualisieren:** stattdessen `supabase/update-auf-v0.9.sql` (enthält v0.6–v0.9, darf mehrfach laufen).
3. Project URL und anon/publishable key in `src/config.ts` eintragen.
4. In der App: Profil → Konto → Apple Health → „Kurzbefehl einrichten“.

Hinweis: Kostenlose Supabase-Projekte pausieren nach 7 Tagen ohne Nutzung – dann einmal im Supabase-Dashboard auf „Restore" klicken.

## Fahrplan

- **v0.2** ✅ – schnellerer Scanner, Konto & Sync, Apple Health per Kurzbefehl, Bewegungsbonus
- **v0.3** ✅ – 271 Grundnahrungsmittel inkl. Getränke (ml), 151 Rezepte, bessere Suche
- **v0.4** ✅ – Eigene Lebensmittel (mit Barcode), Favoriten, Mahlzeit „wie gestern“
- **v0.5** ✅ – neues Design „Porzellan & Küchentisch“
- **v0.6** ✅ – Einträge bearbeiten, Rückgängig, Token nur gehasht, Konto löschen, Update-Hinweis (Migration: `supabase/migration-v0.6.sql`)
- **v0.7** ✅ – lernender Kalorienbedarf, Protein nach Zielgewicht, Gewicht aus Apple Health (Migration: `supabase/migration-v0.7.sql`)
- **v0.8** ✅ – eigene Rezeptfotos, Ordner `src/assets/recipes/<rezept-id>.jpg` für feste Bilder (Migration: `supabase/migration-v0.8.sql`)
- **v0.9** ✅ „Feinschliff“ – Dunkelmodus, Kontrast & Tippflächen nach WCAG, Zoom erlaubt, Statusleiste passt sich an, Startbilder, neue Rezeptgrafiken, Lebensmittel-Symbole, Nutri-Score, Ein-Tipp-Favoriten, Wasser mit „+ Glas“, feste „Eintragen“-Leiste, gruppiertes Profil, Bewegungsbonus aus aktiver Energie, Backup über Teilen, schnellerer Start, sparsamer Sync, Fehlerprotokoll, Klicktests (Migration: `supabase/migration-v0.9.sql`)
- **v0.10** – Erinnerungen per Push, Wochenplan, Einkaufsliste, Allergene-Filter
- **BLS 4.0** – Nährwerte des Bundeslebensmittelschlüssels, sobald die Datei vorliegt
