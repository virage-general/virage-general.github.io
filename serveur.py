#!/usr/bin/env python3
"""Virage Général : serveur Wi-Fi maison. Lancer : python3 serveur.py"""
import asyncio, base64, hashlib, json, pathlib, socket, struct, webbrowser

ICI = pathlib.Path(__file__).resolve().parent
clients = {}   # id -> {"w": writer, "p": présence}
suivant = 0


def adresse_wifi():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))   # n'envoie rien, choisit juste l'interface
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


def envoyer(w, obj):
    d = json.dumps(obj).encode()
    n = len(d)
    tete = bytes([0x81, n]) if n < 126 else bytes([0x81, 126]) + struct.pack(">H", n)
    if not w.is_closing() and w.transport.get_write_buffer_size() < 200_000:
        w.write(tete + d)


def role(c):
    return c["p"].get("r")


def diffuser(ident, p, r):
    # les manettes parlent aux écrans, et les écrans aux manettes
    for i, c in clients.items():
        if i != ident and role(c) != r:
            envoyer(c["w"], {"id": ident, "p": p})


async def websocket(r, w, cle):
    global suivant
    ok = base64.b64encode(hashlib.sha1((cle + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").encode()).digest()).decode()
    w.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
             f"Sec-WebSocket-Accept: {ok}\r\n\r\n").encode())
    suivant += 1
    ident = str(suivant)
    moi = clients[ident] = {"w": w, "p": {}}
    for i, c in clients.items():
        if i != ident and c["p"]:
            envoyer(w, {"id": i, "p": c["p"]})
    try:
        while True:
            a, b = await r.readexactly(2)
            n = b & 127
            if n == 126:
                n = struct.unpack(">H", await r.readexactly(2))[0]
            if n > 8192 or n == 127 or not b & 128:
                break
            masque = await r.readexactly(4)
            d = bytes(x ^ masque[i % 4] for i, x in enumerate(await r.readexactly(n)))
            op = a & 15
            if op == 8:
                break
            if op == 9:
                w.write(bytes([0x8A, len(d)]) + d)
            elif op == 1:
                p = json.loads(d)
                if isinstance(p, dict):
                    moi["p"] = p
                    if p:
                        diffuser(ident, p, role(moi))
    except (asyncio.IncompleteReadError, ConnectionError, ValueError, OSError):
        pass
    finally:
        clients.pop(ident, None)
        diffuser(ident, None, role(moi))


async def client(r, w):
    try:
        ligne = (await r.readline()).decode("latin1").split()
        tetes = {}
        while (l := (await r.readline()).decode("latin1").strip()):
            k, _, v = l.partition(":")
            tetes[k.lower()] = v.strip()
        chemin = ligne[1].split("?")[0] if len(ligne) > 1 else "/"
        if chemin == "/ws" and "sec-websocket-key" in tetes:
            await websocket(r, w, tetes["sec-websocket-key"])
            return
        pages = {"/": "index.html", "/manette": "index.html"}
        for f in ("game.js", "circuits.js", "monde.js", "podium.js", "vitrine.js", "musique.js", "three.min.js", "peerjs.min.js", "qrcode.js"):
            pages["/" + f] = f
        for i in range(12):
            pages[f"/thumbs/t{i}.jpg"] = f"thumbs/t{i}.jpg"
        for f in (ICI / "autos").glob("*.webp"):
            pages["/autos/" + f.name] = "autos/" + f.name
        pages["/moteurs.js"] = "moteurs.js"
        for f in (ICI / "musique").glob("*.mp3"):
            pages["/musique/" + f.name] = "musique/" + f.name
        nom = pages.get(chemin)
        corps = (ICI / nom).read_bytes() if nom else b"Introuvable"
        if nom == "index.html":
            corps = corps.replace(b"<!--LOCAL-->", f'<script>window.LOCAL_SERVER="{URL}"</script>'.encode())
        genre = "text/javascript" if nom and nom.endswith(".js") else "image/jpeg" if nom and nom.endswith(".jpg") else "image/webp" if nom and nom.endswith(".webp") else "audio/mpeg" if nom and nom.endswith(".mp3") else "text/html"
        w.write((f"HTTP/1.1 {'200 OK' if nom else '404 Not Found'}\r\nContent-Type: {genre}{'' if genre.startswith(('image','audio')) else '; charset=utf-8'}\r\n"
                 f"Content-Length: {len(corps)}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n").encode() + corps)
        await w.drain()
    except (ConnectionError, ValueError, OSError):
        pass
    finally:
        w.close()


async def main():
    global URL
    for port in range(8000, 8020):
        try:
            s = await asyncio.start_server(client, "0.0.0.0", port)
            break
        except OSError:
            continue
    else:
        raise SystemExit("Aucun port libre entre 8000 et 8019.")
    URL = f"http://{adresse_wifi()}:{port}"
    print(f"\n  VIRAGE GÉNÉRAL\n\n  Grand écran : http://localhost:{port}\n  Manettes    : {URL}/manette\n\n"
          "  Tous les téléphones doivent être sur le même Wi-Fi.\n  Ctrl+C pour arrêter.\n")
    webbrowser.open(f"http://localhost:{port}")
    async with s:
        await s.serve_forever()

try:
    asyncio.run(main())
except KeyboardInterrupt:
    print("\nÀ bientôt !")
