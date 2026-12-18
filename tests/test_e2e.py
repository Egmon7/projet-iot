"""A lancer quand le systeme tourne : pytest tests"""
import time, uuid, httpx

API = "https://localhost:8443/api"

def client():
    c = httpx.Client(base_url=API, verify=False, timeout=30)  # certificat auto-signe
    a = {"name": "u" + uuid.uuid4().hex[:8], "password": "motdepasse123"}
    c.post("/register", json=a).raise_for_status()
    c.headers["Authorization"] = "Bearer " + c.post("/login", json=a).json()["token"]
    return c

def test_envoi_replication_permissions_conflit():
    time.sleep(6)
    alice, bob = client(), client()
    fid = alice.post("/files", files={"file": ("a.txt", b"bonjour")}).raise_for_status().json()["id"]
    assert alice.get(f"/files/{fid}").content == b"bonjour"
    assert len(alice.get("/files").json()[0]["copies"]) >= 2
    assert bob.get(f"/files/{fid}").status_code == 403
    form = {"file_id": fid, "base_version": "1"}
    assert alice.post("/files", data=form, files={"file": ("a.txt", b"v2")}).status_code == 200
    assert alice.post("/files", data=form, files={"file": ("a.txt", b"v3")}).status_code == 409
