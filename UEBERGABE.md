# Übergabe-Prompt – Butchies KI Studio (Stand 30.11.2026)

Lokale Offline-KI auf einem Mini-PC im Heimnetz (Server: Python stdlib + llama.cpp, Ubuntu 24.04) plus Windows-App „Butchies KI Studio“ (`windows/app/`, pywebview) mit Chat, Bildern, Musik (ACE-Step/YuE2), Token-Rechner/Erklärvideo, Updater. Nutzer: Deutsch, technisch unerfahren, einfach erklären. Dauerbrenner und Fehlerhistorie: `FORTSCHRITT.md`.

## Was gemacht wurde
- Stand laut Git (29.11.2026): **App 0.8.76, Server 0.7.28** (`VERSION` und `server/server.py` müssen immer gleich sein, sonst sieht der Mini-PC kein Update).
- Zuletzt: nur eine Programm-Kopie (Windows-Mutex, hängende alte Kopie wird beendet, 0.8.74/0.8.76), Erklärvideo im Token-Rechner (3 Min., Sprache, Musik, Untertitel, Design-Übernahme, öffnet im Browser, 0.8.69–0.8.73), echte Token-Zählung (`/api/tokenize`), YuE2-Fortschritt aus dem Protokoll und Schalter „Originalzustand“ (0.8.65–0.8.75), Speicher-Aufräumen (Bildmodell/Schnell-KI entladen, 0.8.47), Updater mit Update-Fenster.
- **Achtung:** Der Kopf von `FORTSCHRITT.md` nennt noch „App 0.8.47 / Server 0.7.19“ – veraltet, beim nächsten Eintrag auf den echten Stand bringen.

## Was offen ist (aus `FORTSCHRITT.md`)
- Echt-Tests auf der Hardware: 2. Fenster auf Bildschirm 2, Updater mit Update-Fenster, GPU-Helfer-Download ohne GitHub-API, Musik mit Suno-Prompts, Internet-Recherche ohne Schlüssel, Optimierer + Backup auf dem Mini-PC.
- Schnell-KI (gpt-oss-20b), sd-server-Schnellweg, Q8-Bildmodell, Ghidra/REA, mmproj auf dem Stick.
- Optional: gemeinsame Versionsnummer, KI-Covers, Mini-PC-Weboberfläche abschaltbar.
- `Anleitung.pdf` neu erzeugen (Stand 0.6.8/0.7.5 veraltet); README nennt noch „Version 0.4.0 – nicht auf echter Hardware getestet“.

## Hinweise
Immer Versionsnummer + genauen Update-Weg nennen; GitHub-API nicht ohne Not nutzen (403-Limit); jede `ok=false`-Antwort braucht ein `error`.
