# GOD CONTINUE für ZenTrade AI

| Befehl | Aufgabe |
| --- | --- |
| `GOD CONTINUE` | Den nächsten offenen Eintrag im Strategie- und Skriptordner prüfen und bearbeiten. |
| `GOD CONTINUE – Promptliste` | Diese Befehle mit Kurzbeschreibung und je einem kopierbaren Codeblock anzeigen. Führt keine Aktion aus. |
| `GOD CONTINUE FIX ERRORS` | Fehlerphase ermitteln, Konfiguration vor genehmigter Rücksetzung sichern und den Fix isoliert prüfen. Logs erhalten. |
| `GOD PR CONTINUE` | Geprüfte Änderungen zusätzlich auf einem eigenen Branch committen, pushen und als Draft-PR vorlegen. |
| `GOD CONTINUE – Profile` | Offene Projektprofile oder Integrationskonfigurationen prüfen und dokumentieren. |
| `GOD CONTINUE – Bildschirmzugriff` | Installierte und freigegebene Desktop- oder Browser-Helfer prüfen. Aufnahme und Steuerung separat freigeben lassen. |

## Priorität und Abnahme

1. Lies den [Integrationsplan](../neue%20Strategien%20und%20Scripte/INTEGRATIONSPLAN.md)
   und das [Manifest](../neue%20Strategien%20und%20Scripte/integration-manifest.json).
   Gleiche beide mit den tatsächlichen Dateien und Tests ab. Das Manifest
   enthält beim Anlegen dieser Anleitung fünf integrierte und fünf offene
   Einträge. Prüfe bei jeder Runde den aktuellen Stand.
2. Beginne mit teilweise integrierten Einträgen und deren offenen Nachweisen.
   Ein erster Kandidat für eine Prüfung mit lokalen Testdaten ist
   `zenbot-db-interfaces`. Bestehende Pilotarchive erhalten. Prüfergebnis
   und nächsten Schritt im Manifest festhalten.
3. Verwende synthetische Daten, Offline-Tests oder Paper-Trading. Eine
   Freigabe zur Repo-Arbeit umfasst keine Live-Orders, Copy-Trading-Aktivierung,
   Secrets, Provider-Aufrufe oder Systemänderungen. Vor einem genehmigten
   Rollback aktuelle Konfiguration und vorherigen Stand sichern.
4. Vor einem eigenständigen Projekt öffentliche GitHub-Repositories und
   Lizenzen prüfen. Für lokale Zugriffe außerhalb freigegebener Bereiche
   absoluten Pfad und Zweck nennen und Zustimmung einholen. Berichte den
   absoluten Zielpfad und den GitHub-Status. GitHub Desktop bleibt manuell.
5. Nenne abschließend die geprüften Einträge, Testergebnisse und offenen
   Nachweise. Merge und Release separat beauftragen lassen.