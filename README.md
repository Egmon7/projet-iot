# Système de fichiers distribué (DFS)

Chaque fichier est copié sur 3 nœuds sur 4 : si un nœud tombe, le fichier reste accessible et la copie est recréée.

## À lire
- **[documentation/phase_projet.md](documentation/phase_projet.md)** : notre plan de travail global. On y choisit sa prochaine tâche.
- [documentation/architecture/phase1.md](documentation/architecture/phase1.md) : l'architecture.
- [documentation/livre/presentation.md](documentation/livre/presentation.md) : le livre de référence.

## Le code
| Fichier | Rôle |
|---|---|
| `backend/meta.py` | Serveur central : comptes, fichiers, partage, versions, réparation |
| `backend/node.py` | Nœud de stockage des données |
| `web/src/` | Interface React : une page par fichier (`Login`, `Files`, `Activity`, `Admin`…), appels serveur dans `api.js` |
| `web/nginx.conf` | HTTPS et sécurité |
| `tests/` | Tests (`distributed/run_local.py` sans Docker) |
| `docker-compose.yml` | Lance les 6 conteneurs |

## Lancer
```powershell
copy .env.example .env      # remplir ADMIN_PASSWORD, NODE_KEY, JWT_SECRET
docker compose up -d --build
```
Clé : `python -c "import secrets; print(secrets.token_hex(32))"`. Site : https://localhost:8443 (accepter le certificat).
Ne jamais envoyer `.env` sur GitHub.

## Travailler en groupe
On ne touche jamais directement à `main` ni à `develop`.

```powershell
git checkout develop
git pull
git checkout -b feature/ma-tache        # ou fix/..., docs/...
# ... travailler ...
git add .
git commit -m "Ce que ça fait"
git push -u origin feature/ma-tache
```
Sur GitHub, ouvre une **Pull Request vers `develop`** (pas `main`). Le responsable la vérifie et la fusionne.
`develop` est fusionné dans `main` à chaque version stable.

## Démonstrations
- Panne : `docker compose stop node1`, puis `docker compose start node1`.
- Corruption : `docker compose exec node2 sh -c 'for f in /data/*; do echo x >> $f; done'`, puis « Vérifier ».
