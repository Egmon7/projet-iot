"""Serveur de metadonnees : comptes, droits, versions, replication, reparation."""
import hashlib, os, re, secrets, sqlite3, threading, time, uuid
from contextlib import contextmanager
import httpx, jwt
from argon2 import PasswordHasher
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, Response, UploadFile
from pydantic import BaseModel, Field

# NODES="node1=http://hote:9000,..." permet des machines distinctes
NODES = dict(x.split("=", 1) for x in os.environ.get("NODES", ",".join(f"node{i}=http://node{i}:9000" for i in range(1, 5))).split(","))
R, W, MAX = 3, 2, 100 * 1024 * 1024
# Cle de signature des jetons : fixe si JWT_SECRET est defini, sinon un redemarrage deconnecte tout le monde
SECRET = os.environ.get("JWT_SECRET") or secrets.token_hex(32)
RESERVED = {"admin", "systeme", "system", "root"}  # noms interdits a l'inscription (sans tenir compte de la casse)
AUDIT_KEEP = 10000  # nombre maximal de lignes gardees dans le journal
http = httpx.Client(headers={"x-key": os.environ["NODE_KEY"]}, timeout=10)
ph, lock, seen, fails = PasswordHasher(), threading.RLock(), {}, {}
DUMMY_HASH = ph.hash(secrets.token_hex(16))  # meme cout de calcul quand le compte n'existe pas
db = sqlite3.connect(os.environ.get("DATA_DIR", "/data") + "/meta.db", check_same_thread=False, isolation_level=None)
db.row_factory = sqlite3.Row
db.executescript("""
CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY, pw TEXT);
CREATE TABLE IF NOT EXISTS files(id TEXT PRIMARY KEY, name TEXT, owner TEXT, version INT, deleted INT DEFAULT 0);
CREATE TABLE IF NOT EXISTS versions(file TEXT, version INT, blob TEXT, sha TEXT, size INT, PRIMARY KEY(file,version));
CREATE TABLE IF NOT EXISTS replicas(blob TEXT, node TEXT, PRIMARY KEY(blob,node));
CREATE TABLE IF NOT EXISTS perms(file TEXT, user TEXT, can_write INT, can_delete INT, PRIMARY KEY(file,user));
CREATE TABLE IF NOT EXISTS suspended(name TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS audit(at REAL, user TEXT, action TEXT, target TEXT);
CREATE INDEX IF NOT EXISTS replicas_node ON replicas(node);
CREATE INDEX IF NOT EXISTS perms_user ON perms(user);
CREATE INDEX IF NOT EXISTS files_owner ON files(owner);
CREATE INDEX IF NOT EXISTS audit_user_at ON audit(user, at);
CREATE INDEX IF NOT EXISTS audit_at ON audit(at);
""")

def q(sql, *args):
    with lock:
        return db.execute(sql, args).fetchall()

@contextmanager
def transaction():
    """Toutes les ecritures du bloc sont validees ensemble, ou annulees ensemble en cas d'erreur."""
    with lock:
        db.execute("BEGIN")
        try:
            yield
        except BaseException:
            db.execute("ROLLBACK")
            raise
        db.execute("COMMIT")

def log(user, action, target=""):
    q("INSERT INTO audit VALUES(?,?,?,?)", time.time(), user, action, target)

def url(node, blob):
    return f"{NODES[node]}/blobs/{blob}"

def online():
    return [n for n in NODES if time.time() - seen.get(n, 0) < 15]

def store(node, blob, data, sha):
    try:
        r = http.put(url(node, blob), content=data)
        if r.is_success and r.json()["sha"] == sha:
            q("INSERT OR IGNORE INTO replicas VALUES(?,?)", blob, node)
            return True
    except httpx.HTTPError:
        pass
    return False

def read(node, blob, sha):
    """Retourne le contenu si la copie est saine ; ecarte une copie corrompue."""
    try:
        r = http.get(url(node, blob))
    except httpx.HTTPError:
        return None
    if r.is_success and hashlib.sha256(r.content).hexdigest() == sha:
        return r.content
    if r.is_success:
        q("DELETE FROM replicas WHERE blob=? AND node=?", blob, node)
        log("systeme", "copie corrompue", node)
        try:
            http.delete(url(node, blob))
        except httpx.HTTPError:
            pass  # le nettoyage des orphelins l'effacera plus tard
    return None

def holders(blob):
    return [r["node"] for r in q("SELECT node FROM replicas WHERE blob=?", blob)]

def fetch(blob, sha):
    for n in holders(blob):
        if n in online() and (data := read(n, blob, sha)) is not None:
            return data
    return None

def repair():
    live = "SELECT v.blob, v.sha FROM versions v JOIN files f ON f.id=v.file WHERE f.deleted=0"
    for n in NODES:
        try:
            known = {r["blob"] for r in q("SELECT blob FROM replicas WHERE node=?", n)}
            inv = http.get(f"{NODES[n]}/inventory", timeout=2).raise_for_status().json()
            seen[n] = time.time()
            for b in known - inv.keys():
                q("DELETE FROM replicas WHERE blob=? AND node=?", b, n)
            wanted = {r["blob"] for r in q(live)}
            for b, age in inv.items():
                if b not in wanted and age > 120:  # orphelin ou fichier supprime
                    http.delete(url(n, b))
                    q("DELETE FROM replicas WHERE blob=? AND node=?", b, n)
        except httpx.HTTPError:
            pass
    for v in q(live):
        up = [n for n in holders(v["blob"]) if n in online()]
        spare = [n for n in online() if n not in up]
        if len(up) < R and spare and (data := fetch(v["blob"], v["sha"])) is not None:
            for n in spare[: R - len(up)]:
                if store(n, v["blob"], data, v["sha"]):
                    log("systeme", "replication", n)
    # le journal ne grossit pas sans limite
    q("DELETE FROM audit WHERE rowid <= (SELECT max(rowid) FROM audit) - ?", AUDIT_KEEP)

def loop():
    while True:
        try:
            repair()
        except Exception as e:
            print("reparation:", e)
        time.sleep(5)

threading.Thread(target=loop, daemon=True).start()
app = FastAPI()

class Account(BaseModel):
    name: str = Field(pattern=r"^[A-Za-z0-9_]{3,30}$")
    password: str = Field(min_length=8, max_length=128)

class Share(BaseModel):
    user: str
    can_write: bool = False
    can_delete: bool = False

def me(authorization: str = Header("")):
    try:
        user = jwt.decode(authorization.removeprefix("Bearer "), SECRET, algorithms=["HS256"])["sub"]
        if q("SELECT 1 FROM suspended WHERE name=?", user):
            raise HTTPException(403, "Compte suspendu")
        return user
    except jwt.PyJWTError:
        raise HTTPException(401, "Reconnectez-vous")

@app.post("/register")
def register(a: Account):
    if a.name.lower() in RESERVED:
        raise HTTPException(403, "Nom reserve")
    if q("SELECT 1 FROM users WHERE lower(name)=lower(?)", a.name):  # pas de "Alice" a cote de "alice"
        raise HTTPException(409, "Ce nom est deja pris")
    try:
        q("INSERT INTO users VALUES(?,?)", a.name, ph.hash(a.password))
    except sqlite3.IntegrityError:
        raise HTTPException(409, "Ce nom est deja pris")
    log(a.name, "inscription")

def client_ip(request: Request):
    # Nginx transmet l'adresse du navigateur ; le serveur central n'est joignable que par Nginx
    return request.headers.get("x-real-ip") or (request.client.host if request.client else "?")

@app.post("/login")
def login(a: Account, request: Request):
    # Blocage par couple (adresse, compte) : un attaquant ne peut pas bloquer le compte de quelqu'un d'autre
    key = (client_ip(request), a.name)
    now = time.time()
    with lock:
        recent = [t for t in fails.get(key, []) if now - t < 300]
        fails[key] = recent
        if len(recent) >= 5:
            raise HTTPException(429, "Trop d'essais, attendez 5 minutes")
    row = q("SELECT pw FROM users WHERE name=?", a.name)
    try:
        # on verifie aussi quand le compte n'existe pas, pour ne pas reveler son existence par le temps de reponse
        ph.verify(row[0]["pw"] if row else DUMMY_HASH, a.password)
        if not row:
            raise ValueError
    except Exception:
        with lock:
            fails[key] = fails.get(key, []) + [now]
        log(a.name, "echec de connexion")
        raise HTTPException(401, "Nom ou mot de passe incorrect")
    with lock:
        fails.pop(key, None)
    log(a.name, "connexion")
    return {"token": jwt.encode({"sub": a.name, "exp": int(time.time()) + 3600}, SECRET, algorithm="HS256")}

def access(fid, user, need="read"):
    f = q("SELECT * FROM files WHERE id=? AND deleted=0", fid)
    if not f:
        raise HTTPException(404, "Fichier introuvable")
    if f[0]["owner"] != user:
        p = q("SELECT * FROM perms WHERE file=? AND user=?", fid, user)
        if not p or need == "owner" or (need != "read" and not p[0]["can_" + need]):
            log(user, "acces refuse", fid)
            raise HTTPException(403, "Vous n'avez pas ce droit")
    return f[0]

def current(f):
    return q("SELECT * FROM versions WHERE file=? AND version=?", f["id"], f["version"])[0]

def clean_name(name):
    """Garde seulement le nom du fichier (sans chemin ni caracteres de controle), 255 caracteres maximum."""
    name = re.sub(r"[\x00-\x1f\x7f]", "", (name or "").replace("\\", "/").rsplit("/", 1)[-1]).strip()
    return name[:255] or "sans_nom"

@app.post("/files")
def upload(file: UploadFile = File(), file_id: str = Form(""), base_version: int = Form(0), user: str = Depends(me)):
    f = access(file_id, user, "write") if file_id else None
    if f and f["version"] != base_version:
        raise HTTPException(409, "Conflit : le fichier a change, actualisez")
    data = file.file.read(MAX + 1)
    if len(data) > MAX:
        raise HTTPException(413, "100 Mo maximum")
    blob, sha, fid = uuid.uuid4().hex, hashlib.sha256(data).hexdigest(), file_id or uuid.uuid4().hex
    up = online()
    nodes = secrets.SystemRandom().sample(up, min(R, len(up)))
    if sum(store(n, blob, data, sha) for n in nodes) < W:
        raise HTTPException(503, "Pas assez de noeuds disponibles")
    # si la validation echoue ci-dessous, les copies deja ecrites deviennent orphelines et sont effacees par repair()
    with transaction():  # validation atomique de la version
        if f:
            if not q("SELECT 1 FROM files WHERE id=? AND version=? AND deleted=0", fid, base_version):
                raise HTTPException(409, "Conflit : le fichier a change, actualisez")
            q("UPDATE files SET version=? WHERE id=?", base_version + 1, fid)
        else:
            q("INSERT INTO files(id,name,owner,version) VALUES(?,?,?,1)", fid, clean_name(file.filename), user)
        q("INSERT INTO versions VALUES(?,?,?,?,?)", fid, base_version + 1 if f else 1, blob, sha, len(data))
    log(user, "envoi", fid)
    return {"id": fid}

@app.get("/files")
def listing(search: str = "", user: str = Depends(me)):
    rows = q("""SELECT f.*, p.can_write AS pw, p.can_delete AS pd FROM files f
        LEFT JOIN perms p ON p.file=f.id AND p.user=?
        WHERE f.deleted=0 AND instr(lower(f.name),lower(?))>=(?!='') AND (f.owner=? OR p.user IS NOT NULL)
        ORDER BY f.name COLLATE NOCASE""", user, search, search, user)
    out = []
    for f in rows:
        v, mine = current(f), f["owner"] == user
        out.append({"id": f["id"], "name": f["name"], "owner": f["owner"], "version": f["version"],
                    "size": v["size"], "sha": v["sha"], "copies": holders(v["blob"]),
                    "can_write": mine or bool(f["pw"]), "can_delete": mine or bool(f["pd"]), "can_share": mine})
    return out

@app.get("/files/{fid}")
def download(fid: str, user: str = Depends(me)):
    v = current(access(fid, user))
    data = fetch(v["blob"], v["sha"])
    if data is None:
        raise HTTPException(503, "Aucune copie saine disponible")
    log(user, "telechargement", fid)
    return Response(data, media_type="application/octet-stream")

@app.post("/files/{fid}/verify")
def verify(fid: str, user: str = Depends(me)):
    v = current(access(fid, user))
    return {n: n in online() and read(n, v["blob"], v["sha"]) is not None for n in holders(v["blob"])}

@app.post("/files/{fid}/share")
def share(fid: str, s: Share, user: str = Depends(me)):
    access(fid, user, "owner")
    if s.user == user:
        raise HTTPException(400, "Vous etes deja proprietaire de ce fichier")
    if not q("SELECT 1 FROM users WHERE name=?", s.user):
        raise HTTPException(404, "Utilisateur inconnu")
    q("INSERT OR REPLACE INTO perms VALUES(?,?,?,?)", fid, s.user, s.can_write, s.can_delete)
    log(user, "partage avec " + s.user, fid)

@app.delete("/files/{fid}")
def remove(fid: str, user: str = Depends(me)):
    access(fid, user, "delete")
    q("UPDATE files SET deleted=1 WHERE id=?", fid)
    log(user, "suppression", fid)

@app.get("/me")
def whoami(user: str = Depends(me)):
    return {"name": user, "admin": bool(ADMIN) and user == "admin"}

@app.get("/nodes")
def nodes(user: str = Depends(me)):
    return {n: n in online() for n in NODES}

@app.get("/audit")
def audit(user: str = Depends(me)):
    return [dict(r) for r in q("SELECT * FROM audit WHERE user IN (?, 'systeme') ORDER BY at DESC LIMIT 30", user)]

ADMIN = os.environ.get("ADMIN_PASSWORD", "")
if ADMIN:
    assert len(ADMIN) >= 8, "ADMIN_PASSWORD : 8 caracteres minimum"
    q("INSERT OR REPLACE INTO users VALUES('admin',?)", ph.hash(ADMIN))

def admin(user: str = Depends(me)):
    if not ADMIN or user != "admin":
        raise HTTPException(403, "Reserve a l'administrateur")
    return user

def free_space(n):
    try:
        return http.get(f"{NODES[n]}/health", timeout=2).raise_for_status().json()["free"]
    except httpx.HTTPError:
        return None

@app.get("/admin/overview")
def overview(user: str = Depends(admin)):
    weak = []
    for f in q("SELECT * FROM files WHERE deleted=0"):
        count = len([n for n in holders(current(f)["blob"]) if n in online()])
        if count < R:
            weak.append({"name": f["name"], "copies": count})
    return {
        "users": [dict(r) for r in q("SELECT name, name IN (SELECT name FROM suspended) AS suspended FROM users")],
        "nodes": [{"name": n, "online": n in online(), "free": free_space(n),
                   "copies": len(q("SELECT 1 FROM replicas WHERE node=?", n))} for n in NODES],
        "weak": weak,
        "audit": [dict(r) for r in q("SELECT * FROM audit ORDER BY at DESC LIMIT 50")]}

@app.post("/admin/users/{name}/toggle")
def toggle(name: str, user: str = Depends(admin)):
    if name == "admin":
        raise HTTPException(400, "Impossible")
    if q("SELECT 1 FROM suspended WHERE name=?", name):
        q("DELETE FROM suspended WHERE name=?", name)
    else:
        q("INSERT INTO suspended VALUES(?)", name)
    log(user, "suspension modifiee", name)

@app.get("/files/{fid}/history")
def history(fid: str, user: str = Depends(me)):
    f = access(fid, user)
    shares = q("SELECT user FROM perms WHERE file=?", fid) if f["owner"] == user else []
    return {"versions": [dict(r) for r in q("SELECT version,size,sha FROM versions WHERE file=? ORDER BY version DESC", fid)],
            "shares": [r["user"] for r in shares]}

@app.delete("/files/{fid}/share/{name}")
def revoke(fid: str, name: str, user: str = Depends(me)):
    access(fid, user, "owner")
    q("DELETE FROM perms WHERE file=? AND user=?", fid, name)
    log(user, "partage retire a " + name, fid)

@app.post("/files/{fid}/restore/{version}")
def restore(fid: str, version: int, user: str = Depends(me)):
    access(fid, user, "write")  # hors transaction : un refus reste note dans le journal
    with transaction():
        f = access(fid, user, "write")  # relu dans la transaction pour avoir la version a jour
        old = q("SELECT * FROM versions WHERE file=? AND version=?", fid, version)
        if not old:
            raise HTTPException(404, "Version introuvable")
        new = f["version"] + 1
        q("INSERT INTO versions VALUES(?,?,?,?,?)", fid, new, old[0]["blob"], old[0]["sha"], old[0]["size"])
        q("UPDATE files SET version=? WHERE id=?", new, fid)
    log(user, f"restauration de la version {version}", fid)
