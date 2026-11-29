# Butchies KI Studio – Anleitung (Stand: Mini-PC 0.6.8 / Windows-Programm 0.7.5)

## 1. Überblick
Butchies KI Studio ist eine Offline-KI. Der Mini-PC (Ubuntu, Name `butchies-ki`, feste IP 192.168.178.86) rechnet, das Windows-Programm auf deinem PC ist die Oberfläche (Fenster + Symbol neben der Uhr).

## 2. Installation
1. Mini-PC: Offline-Stick einstecken, vom Stick starten, Installer läuft automatisch.
2. Windows: `Butchies-KI-Setup.exe` ausführen (Link: https://github.com/Butchies/Butchies-ki-studio/raw/main/download/Butchies-KI-Setup.exe).
3. Programm starten – es findet den Mini-PC selbst.

## 3. Cockpit
Zeigt Mini-PC-Status, Live-Werte (Prozessor, Speicher, Temperatur, KI-Tempo, Netzwerk), Aufgaben, Updates und aktive KI. Knöpfe: Schlafen, Aufwecken, Neustart, Aus, Konsole.

## 4. Chat
Neuer Chat (Strg N), Suche (Strg K). Stufe „Auto“ wählt das passende Modell. Der Token-Rechner schätzt Textlängen.

## 5. Modelle
Modelle laden, wechseln (ca. 20 s) und löschen, u. a. Qwen3-Coder und Qwen3.6. Bild-Teil (mmproj) wird beim Offline-Stick mitkopiert.

## 6. Erweiterungen
Zusatzfunktionen per Klick installieren, darunter Ghidra für die Reverse-Analyse (REA; braucht JDK 21).

## 7. Musik
Einfach: Beschreibung + Text, der Titel wird automatisch gesetzt. Erweitert: alle Suno-Optionen (Gender, Referenz-Audio, Weirdness, Style-Influence, Ausschlüsse, Cover, Extend/Repaint). Läuft auch auf der Grafikkarte.

## 8. Grafikkarte als Helfer („Schnell-KI“)
Einstellungen → Grafikkarte: Karte wählen, Schnell-KI einrichten. Beim ersten Start fragt die Windows-Firewall – erlauben. Bei Spielen im Vollbild pausiert sie automatisch. Bilder nutzen TAESD für schnellere Vorschau.

## 9. Werkzeuge verbinden
Einstellungen → Werkzeuge: API-Schlüssel erzeugen und in Claude Code / VS Code eintragen (OpenAI- und Anthropic-kompatibel, Modell `schnell-ki` für die Grafikkarte). Schlüssel lassen sich sperren.

## 10. Updates
Windows-Programm: automatisch bzw. Setup.exe erneut starten. Mini-PC: Cockpit → Updates → „Aktualisieren“. Ältere Versionen werden nie installiert; bei Fehlern gibt es automatisches Zurückrollen.

## 11. Fehlerhilfe
- Mini-PC nicht erreichbar: Cockpit → Aufwecken, Kabel/FRITZ!Box prüfen, im BIOS „Wake on LAN“ und „Power on after AC loss“ aktivieren.
- Langsame KI: kleineres Modell wählen.
- Schnell-KI geht nicht: Firewall-Abfrage erlauben, Grafiktreiber aktualisieren.
