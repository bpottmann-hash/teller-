# Teller 🥗

Ernährungs- und Fortschritts-App für den privaten Test (iPhone, als Web-App/PWA).
Arbeitstitel – der Name lässt sich jederzeit ändern.

## Funktionen (Version 0.1)

- **Erst-Analyse**: Ziel, Geschlecht, Alter, Größe, Gewicht, Tätigkeit, Alltagsbewegung, Sport, Tempo
- **Kalorien- und Makroziel**: Grundumsatz nach Mifflin-St Jeor × Aktivitätsfaktor (PAL), angepasst an das Ziel
- **Tagebuch**: 4 Mahlzeiten, Suche in Grundnahrungsmitteln + Open Food Facts, Barcode-Scanner, Schnell-Eintrag, „Zuletzt gegessen"
- **Rezepte**: 43 Rezepte (Frühstück, Klassiker light, High Protein, Meal Prep, vegetarisch/vegan, Snacks), skalierbar nach Portionen und Ziel-kcal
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

## Fahrplan

- **v0.2** – Apple Health über die Kurzbefehle-App (Schritte, aktive kcal), Sync zwischen Geräten (Supabase, kostenlos)
- **v0.3** – Eigene Lebensmittel & Favoriten, Wochenplan, Einkaufsliste aus Rezepten
- **v0.4** – Rezeptfotos, Benachrichtigungen
