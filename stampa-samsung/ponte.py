#!/usr/bin/env python3
"""Ponte di stampa: gira sul Samsung (Termux). Riceve il buono dal gestionale aperto in Chrome SULLO STESSO Samsung
e lo manda alla Brother QL via Wi-Fi (porta 9100). Non serve Internet, nessuna libreria da installare.
Ascolta solo su 127.0.0.1 (dagli altri apparecchi non si raggiunge) e accetta solo il sito del gestionale."""
import concurrent.futures as cf, json, os, socket, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

VERSIONE = 1
PORTA = int(os.environ.get("ND_PORTA", "9110"))
SITO = os.environ.get("ND_SITO", "https://tigrener.github.io")
STAMPANTE = os.environ.get("ND_STAMPANTE", "")  # solo per le prove: indirizzo:porta
RICORDA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "stampante.txt")
RIGA, ALTO_MAX = 87, 1500  # 696 punti per riga (62 mm); al massimo circa 13 cm
uno_alla_volta = threading.Lock()
fatte = {}  # richieste gia' mandate alla stampante: la stessa richiesta non stampa due volte


def comandi(nero, due_colori=True):
    """nero: righe da 87 byte (1 = stampa). Rotolo continuo da 62 mm, taglio alla fine."""
    alto = len(nero) // RIGA
    o = bytearray(b"\x1bia\x01" + bytes(200) + b"\x1b@\x1bia\x01\x1biS")
    o += b"\x1biz" + bytes([0xCE, 0x0A, 62, 0]) + alto.to_bytes(4, "little") + b"\x00\x00"
    o += b"\x1biM\x40\x1biA\x01\x1biK" + bytes([0x09 if due_colori else 0x08]) + b"\x1bid\x23\x00"
    for y in range(alto):
        riga = int.from_bytes(nero[y * RIGA:(y + 1) * RIGA], "big")
        b = (int(format(riga, "0696b")[::-1], 2) << 12).to_bytes(90, "big")  # la testina va da destra a sinistra
        o += (b"w\x01\x5a" + b + b"w\x02\x5a" + bytes(90)) if due_colori else (b"g\x00\x5a" + b)
    return bytes(o + b"\x1a")


def apri(ip, attesa):
    host, _, porta = ip.partition(":")
    return socket.create_connection((host, int(porta or 9100)), attesa)


def cerca():
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("192.0.2.1", 9))  # non manda niente: serve a sapere il proprio indirizzo
            mio = s.getsockname()[0]
    except OSError:
        return []
    base = mio.rsplit(".", 1)[0]

    def prova(n):
        ip = f"{base}.{n}"
        try:
            apri(ip, 1).close()
            return ip
        except OSError:
            return None
    with cf.ThreadPoolExecutor(64) as p:
        return [x for x in p.map(prova, range(1, 255)) if x and x != mio]


def collega():
    """collegamento gia' aperto con la stampante; se ha cambiato indirizzo la ricerca. OSError se non c'e'."""
    if STAMPANTE:
        return apri(STAMPANTE, 2)
    try:
        with open(RICORDA) as f:
            return apri(f.read().strip(), 2)
    except (OSError, ValueError):
        pass
    trovate = cerca()
    if len(trovate) != 1:
        raise OSError("stampante non trovata" if not trovate else "piu' stampanti in rete")
    s = apri(trovate[0], 3)
    with open(RICORDA, "w") as f:
        f.write(trovate[0])
    return s


def stampa(chi, nero):
    """(codice, esito). 'assente' = non e' partito niente, si puo' ristampare; 'incerto' = guardare la stampante."""
    with uno_alla_volta:
        if chi in fatte:
            return fatte[chi]
        try:
            s = collega()
        except OSError as e:
            print("  Stampante non raggiunta:", e)
            return 503, "assente"
        try:
            with s:
                s.settimeout(15)
                s.sendall(comandi(nero))
                s.shutdown(socket.SHUT_WR)
                s.settimeout(1.5)
                try:  # se la stampante butta giu' il collegamento lo si scopre qui; se tace, va bene
                    while s.recv(256):
                        pass
                except socket.timeout:
                    pass
            r = (200, "mandato")
        except OSError as e:
            print("  Interrotto a meta':", e)
            r = (502, "incerto")
        fatte[chi] = r
        while len(fatte) > 200:
            fatte.pop(next(iter(fatte)))
        return r


class Ponte(BaseHTTPRequestHandler):
    timeout = 20

    def rispondi(self, codice, esito):
        b = json.dumps({"esito": esito, "versione": VERSIONE}).encode()
        self.send_response(codice)
        self.send_header("Access-Control-Allow-Origin", SITO)
        self.send_header("Access-Control-Allow-Methods", "GET, POST")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Richiesta")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def permesso(self):
        if self.headers.get("Origin") == SITO and self.headers.get("Host") == f"127.0.0.1:{PORTA}":
            return True
        self.close_connection = True
        self.rispondi(403, "vietato")
        return False

    def do_OPTIONS(self):
        if self.permesso():
            self.rispondi(200, "ok")

    def do_GET(self):
        if not self.permesso():
            return
        if self.path != "/stato":
            return self.rispondi(404, "sconosciuto")
        with uno_alla_volta:
            try:
                collega().close()
                r = (200, "pronta")
            except OSError:
                r = (503, "assente")
        self.rispondi(*r)

    def do_POST(self):
        if not self.permesso():
            return
        chi, n = self.headers.get("X-Richiesta", ""), self.headers.get("Content-Length", "")
        n = int(n) if n.isdigit() else 0
        if self.path != "/stampa" or not 8 <= len(chi) <= 64 or not 0 < n <= RIGA * ALTO_MAX or n % RIGA:
            self.close_connection = True
            return self.rispondi(400, "sbagliato")
        nero = self.rfile.read(n)
        if len(nero) != n:
            return self.rispondi(400, "sbagliato")
        r = stampa(chi, nero)
        print(time.strftime("%H:%M:%S"), "buono", r[1])
        self.rispondi(*r)

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    try:
        server = ThreadingHTTPServer(("127.0.0.1", PORTA), Ponte)
    except OSError:
        sys.exit("La stampa dei buoni e' gia' accesa. Puoi tornare al gestionale.")
    print("STAMPA DEI BUONI ACCESA. Lascia aperto Termux e torna al gestionale.", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("Stampa dei buoni spenta.")
