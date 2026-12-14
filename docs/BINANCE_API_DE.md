# Binance unter WSL mit dynamischer IPv4

Für historische BTC/USDT-Daten aus dem [öffentlichen Binance-Archiv](https://github.com/binance/binance-public-data) und lokale Simulationen brauchst du keinen API-Schlüssel. Aktiviere Handelsrechte erst, wenn der Schlüssel echte Orders erlauben soll.

Die beiden Abbildungen sind vereinfachte, anonymisierte Darstellungen der Binance-Oberfläche. Sie zeigen keine Kontodaten und bestätigen keine gespeicherte Freigabe.

## 1. Ausgangszustand prüfen

![Nur Lesen ist aktiv. Der IP-Zugriff ist uneingeschränkt.](binance-lesen.png)

Bei aktivierten **Default Security Controls** beschränkt Binance einen HMAC-Schlüssel ohne IP-Beschränkung auf Lesezugriff. Lass diese Sicherheitsfunktion aktiviert. Öffne am betreffenden Schlüssel **Edit restrictions**. [Binance erklärt die Einschränkungen für HMAC-Schlüssel](https://www.binance.com/en/support/faq/detail/360002502072).

## 2. IP-Adresse und Handelspaar eingrenzen

![Handel und Symbolfreigabe sind ausgewählt. Auszahlungen bleiben aus. Nur vertraute IP-Adressen sind zugelassen.](binance-rechte.png)

Ermittle die öffentliche IPv4-Adresse in dem Ubuntu-WSL-Terminal, in dem du ZenTrade AI ausführst. Der folgende Befehl fragt den externen Dienst ipify ab.

```bash
curl -4 https://api.ipify.org && echo
```

Beispielausgabe mit maskierten Ziffern

```text
88.130.xxx.xxx
```

Verwende bei Binance die vollständige Adresse aus deiner aktuellen Ausgabe. Die Zeichenfolge `xxx` dient hier nur der Anonymisierung.

1. Wähle **Restrict access to trusted IPs only**. Trage die öffentliche IPv4 ein, über die WSL Binance erreicht, und bestätige mit **Confirm**. Die interne WSL-Adresse ist dafür ungeeignet.
2. Prüfe **Enable Reading** und **Enable Spot & Margin & Stock Trading**. Der zweite Schalter bündelt mehrere Handelsarten. Er garantiert keine Beschränkung auf Spot.
3. Öffne neben **Enable Symbol Whitelist** den Link **Edit**. Soll der Schlüssel ausschließlich BTC/USDT handeln, prüfe, ob nur **BTCUSDT** ausgewählt ist. Das Häkchen allein zeigt die Liste nicht an.
4. Lass Auszahlungen, Alpha-Auszahlungen, Transfers, Margin-Kredite und Prediction Trading deaktiviert. Auch ohne Auszahlungsrecht kann eine Order Geld kosten.
5. Prüfe die Auswahl vor **Save**. Schließe die Sicherheitsabfrage ab und öffne die Einstellungen erneut. Kontrolliere IP, Symbolliste und Rechte.

## 3. Nach einem IP-Wechsel

Bei dynamischer IP kann der Zugriff nach einem Verbindungswechsel ausfallen. Pausiere den Bot, prüfe die neue öffentliche IPv4 und ersetze den alten Eintrag. Kontrolliere nach dem Speichern die Liste erneut. Lass die IP-Beschränkung eingeschaltet.

## 4. Berechtigung ohne Ausführung prüfen

Starte die Diagnose im Ubuntu-Terminal mit Python 3.8 oder neuer.

```bash
cd ~/ZenTrade_AI
./zentrade_ai binance-test
```

Die Diagnose lädt zuerst `conf.js`, danach bei fehlendem Schlüsselpaar `config.js` im Projektordner der WSL-Kopie. Sie verwendet das erste vollständige Paar aus `binance.key` und `binance.secret` (alternativ `binance.apiKey` und `binance.apiSecret`). Node.js führt die Konfiguration als JavaScript aus. Verwende nur vertrauenswürdige lokale Dateien.

Fehlt ein vollständiges Paar, fragt das Terminal beide Werte verdeckt ab. Bei einem Ladefehler bricht die Diagnose ab. Sie gibt nur den Dateinamen aus und speichert keine zusätzliche Kopie der Schlüssel. Sie kontaktiert die produktive Binance-API. Der Secret Key bleibt lokal und signiert die Anfragen.

Nach der Zeitprüfung fragt das Skript die [Berechtigungen des Schlüssels](https://developers.binance.com/docs/wallet/account/api-key-permission) ab. Fehlen IP-Beschränkung, Lesen oder Spot-Handelsrecht, endet der Test hier. Andernfalls validiert Binance einen simulierten BTCUSDT-Marktkauf über 20 USDT. Ein Erfolg bestätigt die Prüfung dieser Parameter und garantiert keine spätere Ausführung. Bei Fehler -2015 können Schlüssel, IP oder Rechte die Ursache sein.

Für einen lokalen Test mit simulierten Antworten ohne Schlüssel und Netzwerk verwende `python3 -B scripts/test_binance_diagnostic.py`.

Binance bietet für Spot den signierten Testendpunkt `POST /api/v3/order/test`. Er prüft die Anfrage ohne Ausführung an der Börse. Der reguläre Endpunkt `POST /api/v3/order` kann echte Orders erzeugen. Eine lokale Simulation prüft keine Kontoberechtigungen. Siehe [Binance Spot API, Test new order](https://developers.binance.com/en/docs/catalog/core-trading-spot-trading/api/rest-api/trade).

Veröffentliche keine Originalbilder mit QR-Code, Schlüsseln oder IP-Adressen. Falls ein Secret oder ein QR-Code mit Zugangsdaten offengelegt wurde, widerrufe den betroffenen Schlüssel und erstelle einen neuen.
