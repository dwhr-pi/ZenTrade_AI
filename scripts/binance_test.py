"""Read Binance HMAC permissions and validate a BTCUSDT order without execution."""
import getpass
import hmac
import http.client
import json
from pathlib import Path
import subprocess
import sys
import time
import warnings
from urllib.parse import urlencode

ROUTES = {
    "clock": ("GET", "/api/v3/time"),
    "permissions": ("GET", "/sapi/v1/account/apiRestrictions"),
    "test": ("POST", "/api/v3/order/test"),
}


class DiagnosticError(Exception):
    pass


def request(action, key=None, secret=None):
    method, path = ROUTES[action]
    headers = {}
    body = None
    if action != "clock":
        params = dict(symbol="BTCUSDT", side="BUY", type="MARKET",
                      quoteOrderQty="20") if action == "test" else {}
        params.update(recvWindow=5000, timestamp=time.time_ns() // 1000000)
        data = urlencode(params)
        signature = hmac.digest(secret.encode(), data.encode(), "sha256").hex()
        data += "&signature=" + signature
        headers["X-MBX-APIKEY"] = key
        if method == "POST":
            headers["Content-Type"] = "application/x-www-form-urlencoded"
            body = data
        else:
            path += "?" + data

    conn = http.client.HTTPSConnection("api.binance.com", timeout=12)
    try:
        conn.request(method, path, body, headers)
        response = conn.getresponse()
        raw = response.read(65536)
    finally:
        conn.close()
    try:
        result = json.loads(raw)
    except ValueError:
        result = None
    if not isinstance(result, dict):
        raise DiagnosticError(f"Unerwartete Antwort (HTTP {response.status}).")
    code = result.get("code")
    if response.status != 200 or code is not None:
        hints = {
            -2015: "API-Key, öffentliche IP und Berechtigungen prüfen.",
            -2014: "Format des API-Keys prüfen.",
            -1022: "Signatur ungültig. HMAC-Schlüsselpaar prüfen.",
            -1021: "Uhrzeit von Windows und WSL prüfen.",
            -1013: "Binance hat die Testparameter abgelehnt. Symbolfilter prüfen.",
            -2010: "Test abgelehnt. Symbolfreigabe und Kontobeschränkungen prüfen.",
        }
        number = code if type(code) is int else 0
        raise DiagnosticError(f"HTTP {response.status}, Binance-Code {number}. "
                              + hints.get(number, "Binance-Zugriff prüfen."))
    return result


def configured_pair(root):
    node = Path.home() / ".nvm/versions/node/v14.21.3/bin/node"
    for name in ("conf.js", "config.js"):
        config = root / name
        if not config.is_file():
            continue
        try:
            result = subprocess.run(
                [str(node) if node.is_file() else "node", "-e", """
                const write = process.stdout.write.bind(process.stdout)
                process.stdout.write = () => true
                const b = require(process.argv[1]).binance || {}
                write(JSON.stringify([b.key || b.apiKey, b.secret || b.apiSecret]))
                """, str(config)], cwd=root, stdin=subprocess.DEVNULL,
                stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                check=True, timeout=10)
            pair = json.loads(result.stdout)
        except (OSError, ValueError, subprocess.SubprocessError):
            raise DiagnosticError(f"{name} konnte nicht geladen werden. Node.js und Syntax prüfen.") from None
        if not isinstance(pair, list) or len(pair) != 2:
            raise DiagnosticError(f"Unerwartete Ausgabe aus {name}.")
        if all(isinstance(s, str) and s.strip().isascii() and s.strip().isalnum()
               for s in pair):
            print(f"[OK] Binance-Schlüsselpaar aus {name} geladen")
            return tuple(s.strip() for s in pair)
    return None


def credentials():
    pair = configured_pair(Path(__file__).resolve().parents[1])
    if pair:
        return pair
    print("Kein vollständiges HMAC-Schlüsselpaar in conf.js oder config.js gefunden.")
    if not sys.stdin.isatty():
        raise DiagnosticError("Interaktives Terminal erforderlich.")
    with warnings.catch_warnings():
        warnings.simplefilter("error", getpass.GetPassWarning)
        key = getpass.getpass("Binance HMAC API Key (verdeckt): ").strip()
        secret = getpass.getpass("Secret Key (verdeckt): ").strip()
    if not all(s.isascii() and s.isalnum() for s in (key, secret)):
        raise DiagnosticError("Leere oder ungültige HMAC-Eingabe.")
    return key, secret


def diagnose():
    print("Binance Spot · BTCUSDT · nur Validierung, keine Ausführung")
    server = request("clock").get("serverTime")
    if type(server) is not int or abs(server - time.time_ns() // 1000000) > 4000:
        raise DiagnosticError("Serverzeit unplausibel. WSL-Uhr prüfen.")
    print("[OK] Binance erreichbar")
    key, secret = credentials()
    rights = request("permissions", key, secret)
    print("[OK] Signierte Abfrage von dieser IP akzeptiert")
    checks = {"ipRestrict": "IP-Beschränkung", "enableReading": "Leserecht",
              "enableSpotAndMarginTrading": "Spot- und Margin-Handelsrecht"}
    for field, label in checks.items():
        print("[OK]" if rights.get(field) is True else "[FEHLT/UNKLAR]", label)
    if rights.get("enableWithdrawals") is True:
        print("[WARNUNG] Auszahlungen aktiviert. Für diesen Test unnötig.")
    if not all(rights.get(field) is True for field in checks):
        raise DiagnosticError("Testorder übersprungen. Rechte und IP prüfen.")
    if request("test", key, secret) != {}:
        raise DiagnosticError("Unerwartete Antwort auf die Testorder.")
    print("[OK] BTCUSDT-Testorder über 20 USDT validiert. Keine Ausführung.")


def main():
    if len(sys.argv) != 1:
        print("Aufruf ohne Argumente: ./zentrade_ai binance-test")
        return 2
    try:
        diagnose()
        return 0
    except DiagnosticError as error:
        print("[FEHLER]", error)
    except (KeyboardInterrupt, EOFError, getpass.GetPassWarning):
        print("Abbruch bei der sicheren Eingabe.")
    except (OSError, http.client.HTTPException, ValueError):
        print("[FEHLER] Verbindung, TLS oder Eingabe prüfen.")
    return 1


if __name__ == "__main__":
    sys.exit(main())
