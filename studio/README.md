# Kanal-Studio

Private Handy-App für die eigenen Kanäle auf YouTube, Instagram und TikTok: Beiträge mit Bild, Kalender, Analyse, Ideen. Die Zugriffe auf die Plattformen sind nur lesend. Es wird nichts gepostet.

Dieses Repository ist öffentlich. Zahlen, Passwörter und Schlüssel gehören nicht hinein. Sie liegen in der Datenbank der App und in den Secrets bei Cloudflare.

## Auf Cloudflare einrichten

1. Bei Cloudflare unter **Workers & Pages** eine neue Anwendung anlegen und dieses GitHub-Repository verbinden.
2. Einstellungen: Projektname `kanal-studio`, Stammverzeichnis `studio`, kein Build-Befehl, Deploy-Befehl `npx wrangler deploy`. Die Datenbank legt Cloudflare beim ersten Deploy an.
3. In der Anwendung unter **Settings → Variables and Secrets** das Secret `APP_PASSWORT` anlegen, mindestens 16 Zeichen.
4. Die Adresse der App öffnen, anmelden und zum Startbildschirm hinzufügen.
5. In der App unter **Konten** jede Plattform einrichten. Die Schritte stehen dort.

Wird `APP_PASSWORT` geändert, müssen Entwicklerzugänge und Claude-Schlüssel neu eingetragen und die Konten neu verbunden werden.

## Entwickeln

    npm install
    npm test        # gegen nachgebaute Plattformen, ohne Netz
    npm run dev     # APP_PASSWORT in .dev.vars eintragen

- `src/plattformen.js`: Anmeldung und Abruf je Plattform
- `src/daten.js`: Datenbank, Speichern, automatischer Abruf (je Konto etwa alle 3 Stunden)
- `src/index.js`: Login und Schnittstelle
- `public/`: Oberfläche
