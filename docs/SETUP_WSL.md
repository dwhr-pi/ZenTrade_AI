# ZenTrade AI unter Ubuntu in WSL

Für den lokalen CSV-Betrieb eine eigene Kopie im Linux-Dateisystem
verwenden. Der Windows-Checkout und Ubuntu dürfen sich kein
`node_modules` teilen. Die Abhängigkeiten kommen aus `package-lock.json`.
Das alte Modularchiv wird nicht benötigt.

## Einmalige Installation in einer frischen Kopie

Vorausgesetzt werden nvm mit Node 14.21.3 und npm 6, Python 3.10,
GNU Make und g++. Die Node-Header stammen aus der nvm-Installation.

```bash
cd ~/ZenTrade_AI
nvm use
bash scripts/setup-wsl.sh
```

Das Skript bricht bei einem vorhandenen `node_modules` ab. Es installiert
die Laufzeitpakete und baut TA-Lib und Tulip lokal aus den Quellen.
Die allgemeinen Installationsskripte einschließlich Webpack, genetischem
Backtester und Snyk-Patches laufen dabei nicht. Die Weboberfläche wird
nicht neu gebaut. Node 14 ist veraltet. Diese Umgebung ist für lokale
Tests mit synthetischen Daten vorgesehen. Keine Schlüssel hinterlegen.

## Bereits eingerichtete Kopie prüfen

```bash
cd ~/ZenTrade_AI
nvm use
node zenbot.js list-strategies --conf ./conf-examples/csv.conf.js
```

Für den getrennten SQLite-Test wird Node 22.23.5 mit `node:sqlite`
verwendet. Der Test nutzt den lokalen Stub und die Strategie
`volume_universal`. Die für Node 14 kompilierten nativen Module sind
an diese Node-Version gebunden.

```bash
nvm exec 22.23.5 node scripts/test-db-interface-handover.js
nvm exec 22.23.5 node scripts/test-backfill-sim-e2e.js
```
