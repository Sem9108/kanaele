# Jarvis

Privater Assistent: Gespräch, Aufgaben, Zahlen, Gedächtnis, je Marke getrennt. Die App läuft als private Seite im eigenen Claude-Konto, Daten liegen in ihrer Datenbank und nicht in diesem öffentlichen Repository.

- `index.html`: die App
- `mac/jarvis-zahlen.js`: liest auf dem Mac den sichtbaren Text der eigenen Kanalseiten aus den angemeldeten Chrome-Profilen und legt `jarvis-zahlen.json` in Downloads ab. Diese Datei in Jarvis unter „Zahlen“ laden.

Vorher in Chrome je Profil einschalten: Darstellung → Entwickler → JavaScript von Apple Events erlauben.

    osascript -l JavaScript ~/jarvis-zahlen.js        # Zahlen holen
    osascript -l JavaScript ~/jarvis-zahlen.js neu    # Profile neu zuordnen
