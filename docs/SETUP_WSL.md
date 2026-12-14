# ZenTrade AI unter Ubuntu in WSL

## Paper-Dashboard mit öffentlichen Binance-Kursen

### Hintergrundtests und Marktübersicht

Öffne [Backtesting](http://127.0.0.1:17381/backtests). Die lokale Liste startet mit dem Paper-Paar BTCUSDT. Ergänze Binance-Spot-Symbole durch Komma getrennt. Wähle Strategie, Kerzendauer, 1 bis 30 Tage, Startkapital je Paar und Gebühr pro Ausführung. Klicke auf **Liste und Parameter speichern**. Wähle ein Paar oder **Alle freigegebenen Paare** und anschließend **Im Hintergrund starten**.

Der Test läuft unabhängig vom Browser im Webprozess. Die Paare werden nacheinander mit öffentlichen Binance-Kerzen und getrennten virtuellen Konten ausgewertet. MACD und RSI verwenden 180 Kerzen Vorlauf. Die Ausführung erfolgt zur nächsten Eröffnung. Offene Positionen werden zum Schlusskurs bewertet. Gebühren sind einstellbar, Slippage ist nicht enthalten. Die letzten zehn Läufe bleiben in `data/paper-btc/backtests.json`. Ein Neustart unterbricht einen aktiven Test.

Übersicht und Zenbot Classic zeigen die 24-Stunden-Daten dieser Liste. Die Liste erteilt keine Handelserlaubnis und wird nicht mit der Binance-API-Whitelist synchronisiert. Die laufende Paper-Strategie bleibt auf BTCUSDT.

Über die Navigation wechselst du zwischen Übersicht, [Live-Charts](http://127.0.0.1:17381/charts), [Handelsverlauf](http://127.0.0.1:17381/history), [Statistik](http://127.0.0.1:17381/stats), [Zenbot Classic](http://127.0.0.1:17381/classic) und [Simulationen](http://127.0.0.1:17381/reports).
Die Live-Charts zeigen Minutenkerzen und Volumen für 30, 60 oder 180 Minuten.
Die Statistik wertet die letzten 100 Ausführungen aus. Zenbot Classic zeigt eine Momentaufnahme. Unter Simulationen findest du gespeicherte Berichte und historische Beispiele, die vom Paper-Konto getrennt bleiben.

Öffne [das lokale Dashboard](http://127.0.0.1:17381/) in Windows. In WSL steuern diese Befehle die Sitzung.

```bash
cd ~/ZenTrade_AI
./zentrade_ai paper-web start
./zentrade_ai paper-web status
./zentrade_ai paper-web stop
```

Der separate Prozess nutzt die Zenbot-MACD-Strategie, öffentliche BTCUSDT-Minutenkerzen und eine eigene simulierte Abrechnung ohne Kontozugriff. Er lädt keine conf.js. Startwert 1.000 USDT, Einsatz 99 % bei Kauf, vollständiger Verkauf, je 0,10 % simulierte Gebühr, keine Slippage. Die Ausführung erfolgt zum ersten abgerufenen Kurs nach dem Signal einer abgeschlossenen Kerze. Bei Datenlücken werden keine Ausführungen nachgeholt.

Die Sitzung zentrade-paper läuft mit tmux und Node 22.23.5 aus nvm. Der Prozess startet nach Abstürzen erneut. Nach Windows-Neustart oder WSL-Shutdown erneut start ausführen. Kontostand und letzte 100 Ausführungen liegen lokal in data/paper-btc/state.json. Stoppen schließt keine Position.

Für den lokalen CSV-Betrieb eine eigene Kopie im Linux-Dateisystem
verwenden. Der Windows-Checkout und Ubuntu dürfen sich kein
`node_modules` teilen. Die Abhängigkeiten kommen aus `package-lock.json`.
Das alte Modularchiv wird nicht benötigt.

## Ubuntu-Dateien im Windows-Explorer finden

Kopiere den gewünschten Windows-Pfad in die Adressleiste des Explorers.
Die Beispiele gelten für die WSL-Distribution `Ubuntu` und den Linux-Benutzer `ubuntu`.

| Inhalt | Ubuntu | Windows-Explorer |
|---|---|---|
| Systemweite Linux-Konfiguration | `/etc` | `\\wsl.localhost\Ubuntu\etc` |
| Persönlicher Ordner | `/home/ubuntu` | `\\wsl.localhost\Ubuntu\home\ubuntu` |
| ZenTrade-Laufzeitkopie | `~/ZenTrade_AI` | `\\wsl.localhost\Ubuntu\home\ubuntu\ZenTrade_AI` |
| Aktive Projektkonfiguration in WSL | `~/ZenTrade_AI/conf.js` | `\\wsl.localhost\Ubuntu\home\ubuntu\ZenTrade_AI\conf.js` |
| Windows-Laufwerk C | `/mnt/c` | `C:\` |

Um `/etc` direkt aus Ubuntu im Explorer zu öffnen, führe im WSL-Terminal Folgendes aus.

```bash
cd /etc && explorer.exe .
```

### Welche Konfiguration verwendet ZenTrade?

Bei einem Start aus `~/ZenTrade_AI` verwendet ZenTrade die dortige `conf.js`.
Die Datei im Windows-Repository unter `C:\Users\Daniel\Documents\GitHub\ZenTrade_AI\conf.js`
ist eine separate Kopie. Änderungen werden nicht automatisch synchronisiert.
Für die [Binance-Diagnose](BINANCE_API_DE.md) musst du in `/etc` nichts ändern.

### Speicherort der virtuellen Festplatte

WSL 2 speichert das Linux-Dateisystem einschließlich `/etc` und `/home/ubuntu`
in einer virtuellen Festplatte. Auf dieser Ubuntu-Installation liegt sie unter

```text
%LOCALAPPDATA%\Packages\CanonicalGroupLimited.Ubuntu_79rhkp1fndgsc\LocalState\ext4.vhdx
```

Der Speicherort kann bei anderen Installationen abweichen. Bearbeite einzelne
Dateien in Ubuntu oder über `\\wsl.localhost\Ubuntu\`. Lass die VHDX-Datei unverändert.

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
