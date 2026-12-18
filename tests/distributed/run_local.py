"""5 processus reels sur des ports distincts (sans Docker) : python tests/distributed/run_local.py"""
import os, subprocess, sys, tempfile, time
from pathlib import Path
import httpx

back = Path(__file__).resolve().parents[2] / "backend"
tmp, procs = Path(tempfile.mkdtemp()), {}
ports = {f"node{i}": 9100 + i for i in range(1, 5)}

def start(name, module, port):
    (tmp / name).mkdir(exist_ok=True)
    env = {**os.environ, "NODE_KEY": "cle-de-test-locale-0123456789", "ADMIN_PASSWORD": "admin-test-123", "DATA_DIR": str(tmp / name),
           "NODES": ",".join(f"{n}=http://127.0.0.1:{p}" for n, p in ports.items())}
    procs[name] = subprocess.Popen([sys.executable, "-m", "uvicorn", f"{module}:app", "--port", str(port),
        "--log-level", "error"], cwd=back, env=env)

def wait(label, check, limit=40):
    t = time.time()
    while time.time() - t < limit:
        try:
            if check():
                print(f"OK  {label} ({time.time() - t:.1f} s)"); return
        except httpx.HTTPError:
            pass
        time.sleep(.5)
    raise SystemExit("ECHEC " + label)

try:
    for n, p in ports.items():
        start(n, "node", p)
    start("meta", "meta", 8100)
    def client(name):
        c = httpx.Client(base_url="http://127.0.0.1:8100", timeout=30)
        a = {"name": name, "password": "motdepasse123"}
        wait("compte " + name, lambda: c.post("/register", json=a).is_success)
        c.headers["Authorization"] = "Bearer " + c.post("/login", json=a).json()["token"]
        return c
    alice, bob = client("alice"), client("bob")
    anon = httpx.Client(base_url="http://127.0.0.1:8100", timeout=30)
    wait("nom reserve refuse", lambda: anon.post("/register", json={"name": "Admin", "password": "motdepasse123"}).status_code == 403)
    wait("doublon de casse refuse", lambda: anon.post("/register", json={"name": "ALICE", "password": "motdepasse123"}).status_code == 409)
    wait("compte inconnu refuse", lambda: anon.post("/login", json={"name": "personne", "password": "motdepasse123"}).status_code == 401)
    wait("/me sans droit admin", lambda: alice.get("/me").json() == {"name": "alice", "admin": False})
    wait("4 noeuds en ligne", lambda: all(alice.get("/nodes").json().values()))
    r = alice.post("/files", files={"file": ("a.txt", b"bonjour")}); r.raise_for_status()
    fid = r.json()["id"]
    info = lambda: alice.get("/files").json()[0]
    on_disk = lambda n: [p for p in (tmp / n).iterdir() if p.read_bytes() == b"bonjour"]
    wait("3 copies sur disque", lambda: sum(bool(on_disk(n)) for n in ports) == 3)
    wait("telechargement", lambda: alice.get(f"/files/{fid}").content == b"bonjour")
    wait("acces refuse sans partage", lambda: bob.get(f"/files/{fid}").status_code == 403)
    wait("partage avec soi-meme refuse", lambda: alice.post(f"/files/{fid}/share", json={"user": "alice"}).status_code == 400)
    alice.post(f"/files/{fid}/share", json={"user": "bob"}).raise_for_status()
    wait("lecture apres partage", lambda: bob.get(f"/files/{fid}").content == b"bonjour")
    wait("suppression refusee a bob", lambda: bob.delete(f"/files/{fid}").status_code == 403)
    dead = info()["copies"][0]
    procs[dead].kill()
    wait("telechargement avec un noeud arrete", lambda: alice.get(f"/files/{fid}").content == b"bonjour")
    wait("copie reconstruite", lambda: len([n for n in info()["copies"] if n != dead]) == 3)
    start(dead, "node", ports[dead])
    wait("noeud revenu", lambda: alice.get("/nodes").json()[dead])
    bad = [n for n in info()["copies"] if n != dead][0]
    on_disk(bad)[0].write_bytes(b"altere")
    wait("corruption detectee", lambda: alice.post(f"/files/{fid}/verify").json()[bad] is False)
    form = {"file_id": fid, "base_version": "1"}
    send = lambda: alice.post("/files", data=form, files={"file": ("a.txt", b"v2")}).status_code
    wait("version 2", lambda: send() == 200)
    wait("conflit detecte", lambda: send() == 409)
    wait("restauration version 1", lambda: alice.post(f"/files/{fid}/restore/1").is_success
         and alice.get(f"/files/{fid}").content == b"bonjour")
    alice.delete(f"/files/{fid}/share/bob").raise_for_status()
    wait("partage retire", lambda: bob.get(f"/files/{fid}").status_code == 403)
    boss = httpx.Client(base_url="http://127.0.0.1:8100", timeout=30)
    token = boss.post("/login", json={"name": "admin", "password": "admin-test-123"}).json()["token"]
    boss.headers["Authorization"] = "Bearer " + token
    wait("/me admin", lambda: boss.get("/me").json()["admin"] is True)
    wait("supervision admin", lambda: len(boss.get("/admin/overview").json()["nodes"]) == 4)
    wait("admin interdit a alice", lambda: alice.get("/admin/overview").status_code == 403)
    boss.post("/admin/users/bob/toggle").raise_for_status()
    wait("compte suspendu bloque", lambda: bob.get("/files").status_code == 403)
    print("TOUS LES SCENARIOS PASSENT")
finally:
    for p in procs.values():
        p.kill()
