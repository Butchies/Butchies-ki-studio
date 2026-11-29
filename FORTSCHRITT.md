# Butchies KI Studio – Fortschritt

Diese Datei führt Claude selbst weiter: offene Aufgaben, gelöste Fehler, Dauerbrenner. Bei jeder Änderung hier nachtragen.
Stand: 29.11.2026 · Windows-App 0.8.47 · Mini-PC-Server 0.7.19 (Datei `VERSION` muss immer gleich `server/server.py` sein)

## Offen (noch zu tun)
- [ ] Echt-Test auf der Hardware: 2. Fenster auf Bildschirm 2 (groß, schließt/minimiert mit Hauptfenster)
- [ ] Echt-Test: Updater mit Update-Fenster (`update.ps1`) – Installation und Neustart
- [ ] Echt-Test: GPU-Helfer-Download ohne GitHub-API (Atom + expanded_assets)
- [ ] Echt-Test: Musik mit Suno-Prompts (Trance-Beispiel), Songliste lädt wieder
- [ ] Echt-Test: Internet-Recherche ohne Schlüssel (DuckDuckGo-Fallback) auf dem Mini-PC
- [ ] Optimierer auf dem echten Mini-PC (sysctl/Governor), Backup + Zurückspielen
- [ ] Schnell-KI (gpt-oss-20b), sd-server-Schnellweg, Q8-Bildmodell, Ghidra/REA, mmproj auf dem Stick
- [ ] Optional: eine gemeinsame Versionsnummer, KI-erzeugte Covers, Mini-PC-Weboberfläche abschaltbar
- [ ] Anleitung.pdf neu erzeugen (Stand 0.6.8/0.7.5 ist veraltet)

## Gelöst (erfolgreich behoben)
- ace-synth "invalid output_format 'wav'" → `wav24` (Server 0.6.10, App 0.7.8)
- Mini-PC sah keine Updates → `VERSION`-Datei war veraltet
- Falscher Download-Link (Mini-PC-Setup statt Windows-Installer)
- GPU-Helfer "Kein Windows-Vulkan-Paket" → ältere Releases durchsucht
- Bestätigungsdialog hinter dem Einstellungsfenster → Popover im offenen Dialog
- Stil-Box überlagerte andere Spalten / Text lief seitlich weg
- Startanimation bei jedem Minimieren/Maximieren
- Suno-Prompts: Tags wurden plattgemacht → jetzt nach ACE-Step-1.5-Regeln (Tags bleiben, BPM/Tonart/Länge als Parameter)
- 0.8.3: Suno-Code steckte versehentlich in `loadMusic` → Songliste blieb leer ("Meine Songs sind weg") – in 0.8.4 behoben, die Songs liegen unverändert auf dem Mini-PC
- Updates-Karte zeigte `${esc(...)}` statt Version (0.8.5)
- Upload-Limit 8 MB/20 MB im Chat entfernt, Server-Körper bis 600 MB (0.8.6)
- Internet-Recherche verlangte Brave-Schlüssel → jetzt standardmäßig an, ohne Schlüssel über DuckDuckGo (Server 0.7.3)
- GPU-Helfer "HTTP 403 rate limit exceeded" → GitHub-API (Limit) umgangen (0.8.6)

- Leistungstest: alle PC-Geräte »Fehler 200« → die Grafikkarte war noch mit einem anderen Auftrag belegt, die Antwort sagte nur ok=false. Jetzt klare Meldung, der Test wartet, bis PC/Mini-PC frei sind; Wartezeit zählt nicht mit; Mini-PC-Test ohne Start = Fehler statt Fantasiezeit (App 0.8.47)
- PC-Speicher blieb belegt: Bildmodell (sd-server) blieb dauerhaft geladen, Schnell-KI lief immer, abgebrochene Musik-/Bild-Programme konnten hängen bleiben. Jetzt: Bildmodell nach 60 s ohne Bild entladen, Schnell-KI nach 10 min ohne Anfrage entladen (lädt beim nächsten Chat neu), Hilfsprogramme jedes Auftrags werden am Ende immer beendet (App 0.8.47)
- Bild im Chat: lange nichts zu sehen → Übersetzung lief VOR der Anzeige (bis 60 s). Jetzt erscheint die Nachricht sofort, Übersetzung höchstens 20 s; weicht das Programm auf den Mini-PC aus, steht der Grund dabei (App 0.8.47)
- Mini-PC-Bild »Protokoll prüfen«, aber es gab kein Protokoll → jetzt `/var/lib/butchies-ki/bild.log` + Grund in der Meldung (Server 0.7.19)

- Bild-Auftrag nach »Nochmal versuchen«/↻ landete bei der Text-KI (»Ich kann kein Bild erstellen«) → geht jetzt wieder an das Bildmodell (App 0.8.47)
## Wiederkehrende Probleme (hier aufpassen)
9. **»Fehler 200«** – heißt immer: Server antwortete ok=false ohne Text. Jede ok=false-Antwort braucht ein `error`.
10. **Speicher auf dem PC** – alles, was Modelle lädt, muss nach getaner Arbeit wieder raus (RUNP/free_runp, SD_IDLE, FAST_IDLE).
1. **Änderungen nicht sichtbar** – meist nicht installiert/aktualisiert. Immer Versionsnummer + genauen Update-Weg nennen.
2. **Version-Dateien nicht gleich** – `VERSION` und `server.py` zusammen erhöhen, sonst sieht der Mini-PC kein Update.
3. **Auto-Updater** – schloss das Programm, installierte aber nicht (still installiert, `skipifsilent` startete nichts). Seit 0.8.6: Update-Fenster per PowerShell, wartet aufs Beenden, installiert, startet neu. Log: `%LOCALAPPDATA%…\update\install.log`.
4. **Zwei Fenster/Monitore** – mehrfach nachgebessert; Vorbild ist das Video-Converter-Repo (`Dual`, `WIN2`). Gemischte GPUs (iGPU 760M + externe RX 7600M XT) machen Fenster-Probleme wahrscheinlich.
5. **GitHub-Abruflimit** – nie ohne Not die API verwenden (403).
6. **Playwright-Tests** – App cached UI-Dateien (neu starten), `evaluate` ohne Promise-await, Einstellungen sind ein `<dialog>`.
7. **Layout-Überlappungen** – `min-width:0`, `[hidden]{display:none!important}` beachten.
8. **Musikqualität** – ACE-Step mag keine Widersprüche zwischen Stil und Text; 6–10 Silben je Zeile.
