# Système de fichiers distribué (prototype)

## Lancer
Prérequis : Docker Desktop (ou Docker Engine + Compose), démarré, et Internet pour la première construction.

    cp .env.example .env    # puis remplir ADMIN_PASSWORD (8 caractères min.), NODE_KEY (16 min.) et JWT_SECRET (facultatif)

Générer une clé : `python -c "import secrets; print(secrets.token_hex(32))"` (une pour NODE_KEY, une autre pour JWT_SECRET).
Sans JWT_SECRET, chaque redémarrage du serveur central déconnecte tout le monde. Puis :

    docker compose up --build

Compte administrateur : admin.

Ouvrir https://localhost:8443 (accepter le certificat auto-signé), attendre que les 4 nœuds soient en ligne, créer un compte.
Arrêter : `docker compose down` (ajouter `-v` pour effacer les données).

## Démonstrations
- Panne : `docker compose stop node1`. Après environ 15 s il passe hors ligne, le fichier reste téléchargeable et les copies sont recréées.
- Retour : `docker compose start node1`.
- Corruption : `docker compose exec node2 sh -c 'for f in /data/*; do echo x >> $f; done'`, puis bouton « Vérifier » (si node2 détient une copie).
- Permissions : créer un second compte et partager un fichier.
- Tests : `pip install pytest httpx` puis `pytest tests`.

## Architecture
React + Nginx (HTTPS) -> serveur de métadonnées FastAPI + SQLite -> 4 nœuds FastAPI. R = 3, W = 2.

## Limites (à dire au jury)
- Les données passent par le serveur central (l'étape 1 proposait un transfert direct).
- HTTP non chiffré à l'intérieur du réseau Docker ; TLS seulement entre navigateur et Nginx.
- Une seule clé interne (NODE_KEY) partagée par tous les nœuds.
- Fichiers chargés en mémoire, serveur central unique, pas de quotas.
- Le serveur interroge les nœuds (au lieu de signaux envoyés par les nœuds).

## Test distribué sans Docker
    pip install fastapi uvicorn httpx argon2-cffi PyJWT python-multipart
    python tests/distributed/run_local.py

Architecture cible et écarts : documentation/architecture/phase1.md
