"""Noeud de stockage : conserve des blobs, accessible seulement avec la cle interne."""
import hashlib, hmac, os, re, shutil, time
from pathlib import Path
from fastapi import Depends, FastAPI, Header, HTTPException, Request, Response

DATA, KEY = Path(os.environ.get("DATA_DIR", "/data")), os.environ["NODE_KEY"]
if len(KEY) < 16:
    raise SystemExit("NODE_KEY : 16 caracteres minimum")

def auth(x_key: str = Header("")):
    if not hmac.compare_digest(x_key.encode(), KEY.encode()):  # comparaison en temps constant
        raise HTTPException(403)

app = FastAPI(dependencies=[Depends(auth)])

def path(blob: str) -> Path:
    if not re.fullmatch(r"[0-9a-f]{32}", blob):  # bloque ../
        raise HTTPException(400)
    return DATA / blob

@app.put("/blobs/{blob}")
async def put(blob: str, request: Request):
    target = path(blob)
    data = await request.body()
    tmp = target.with_suffix(".tmp")
    with open(tmp, "wb") as f:
        f.write(data); f.flush(); os.fsync(f.fileno())
    tmp.replace(target)  # ecriture atomique
    return {"sha": hashlib.sha256(data).hexdigest()}

@app.get("/blobs/{blob}")
def get(blob: str):
    if not path(blob).exists():
        raise HTTPException(404)
    return Response(path(blob).read_bytes())

@app.delete("/blobs/{blob}")
def delete(blob: str):
    path(blob).unlink(missing_ok=True)

@app.get("/inventory")
def inventory():
    return {p.name: time.time() - p.stat().st_mtime for p in DATA.iterdir() if not p.suffix}

@app.get("/health")
def health():
    return {"free": shutil.disk_usage(DATA).free}
