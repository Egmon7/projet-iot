# Suivi du projet : système de fichiers distribué

Dernière mise à jour : 18 décembre 2026

Légende : `[x]` fait et vérifié · `[ ]` à faire · `[~]` fait mais pas encore vérifié

---

## Phase 0 : prototype de départ

- [x] Serveur central (FastAPI + SQLite) : comptes, droits, versions, placement des copies
- [x] 4 nœuds de stockage (FastAPI) protégés par une clé secrète
- [x] Réplication en 3 copies, envoi validé à 2 copies sur 3
- [x] Empreinte SHA-256 vérifiée à l'écriture et à la lecture
- [x] Surveillance des nœuds toutes les 5 s, hors ligne après 15 s
- [x] Réparation automatique des copies manquantes ou abîmées
- [x] Nettoyage des copies orphelines (après 2 minutes)
- [x] Versions, restauration, détection des conflits
- [x] Partage avec droits (lecture, modification, suppression) et retrait du partage
- [x] Compte administrateur : supervision, suspension des comptes, journal complet
- [x] Docker Compose (6 conteneurs) et HTTPS par Nginx
- [x] Test local sans Docker (`tests/distributed/run_local.py`)

## Phase 1 : sécurité et robustesse

- [x] Connexion : temps de réponse identique, que le compte existe ou non
- [x] Blocage après 5 échecs par couple (adresse, compte), et non plus par compte seul
- [x] Noms réservés refusés (`admin`, `systeme`, etc.), quelle que soit la casse ; pas de doublon `alice` / `ALICE`
- [x] Clé des nœuds comparée en temps constant ; 16 caractères minimum
- [x] Plus de clé par défaut dans Docker Compose : NODE_KEY et ADMIN_PASSWORD obligatoires
- [x] Clé de signature des jetons configurable (`JWT_SECRET`) : les sessions survivent à un redémarrage
- [x] En-têtes de sécurité Nginx (CSP, protection contre l'affichage dans un cadre, version masquée), TLS 1.2 et 1.3
- [x] Transactions sûres pour l'envoi et la restauration
- [x] Noms de fichiers nettoyés ; partage avec soi-même refusé
- [x] Journal limité à 10 000 lignes ; index sur les tables les plus consultées
- [x] Redémarrage automatique des conteneurs
- [x] Test local étendu à 25 scénarios, tous réussis

## Phase 2 : lancement réel avec Docker

- [x] Fichier `.env` créé (ADMIN_PASSWORD, NODE_KEY)
- [x] `docker compose up --build` : les 6 conteneurs démarrent
- [x] Site accessible sur https://localhost:8443
- [x] Création de compte, envoi de fichiers, 3 copies visibles
- [ ] Ajouter `JWT_SECRET` dans `.env`
- [ ] Démonstration de panne : `docker compose stop node1`, puis vérifier la recopie
- [ ] Démonstration de copie abîmée (commande du README), puis bouton « Vérifier l'intégrité »
- [ ] Lancer `pytest tests/test_e2e.py` sur le système Docker
- [ ] Supprimer ou suspendre le compte de test `demo_visuel`

## Phase 3 : interface

- [x] Nouvelle interface inspirée de la page d'accueil du modèle Dusk (police Geist, pilules de verre)
- [x] Thème nuit `#06061b` unique, carte de connexion `#0e092f`
- [x] Page de connexion : grand titre, onglets Connexion / Inscription, cartes flottantes
- [x] Vue Fichiers : statistiques, état des nœuds, glisser-déposer avec progression, filtres, recherche
- [x] Panneau de détails : droits, empreinte, état des copies, vérification, versions, partages
- [x] Fenêtres de partage et de suppression, notifications
- [x] Vue Activité (journal lisible)
- [~] Vue Administration (codée, pas encore vue dans le navigateur)
- [ ] Vérifier l'affichage sur petit écran (téléphone, tablette)

## Phase 4 : documentation

- [x] README à jour (clés, lancement)
- [x] `documentation/architecture/phase1.md` : section « État actuel » corrigée
- [ ] Mettre à jour le PDF explicatif : nouvelle interface, liste des fichiers (`extra.jsx` n'existe plus), failles corrigées
- [ ] Captures d'écran pour la soutenance
- [ ] Préparer le déroulé de la démonstration devant le jury

## Phase 5 : écarts avec le cahier des charges

- [ ] Passer de SQLite à **PostgreSQL** (SQLAlchemy + Alembic)
- [ ] **Signaux de vie (heartbeats)** envoyés par les nœuds, avec enregistrement du nœud au démarrage
- [ ] **Notifications en direct** par WebSocket (remplace le rechargement toutes les 4 s)
- [ ] Tableau de bord dédié
- [ ] Réplication directe entre nœuds (le fichier ne passe plus par le serveur central)

## Phase 6 : fonctions supplémentaires

- [ ] Dossiers
- [ ] Renommage d'un fichier
- [ ] Partage avec date d'expiration
- [ ] Quotas par utilisateur
- [ ] Purge des anciennes versions
- [ ] Envoi et téléchargement par morceaux (sans charger le fichier en mémoire)
- [ ] Mot de passe oublié / changement de mot de passe

## Phase 7 : qualité du code et sécurité avancée

- [ ] Découper `backend/meta.py` en modules (`api/`, `services/`, `models/`)
- [ ] Vrais tests pytest (unitaires et intégration) et intégration continue
- [ ] Figer les versions des dépendances (`requirements.txt`, `package-lock.json`)
- [ ] Vérifications de santé (healthchecks) dans Docker Compose
- [ ] Chiffrement TLS entre le serveur central et les nœuds
- [ ] Une clé différente par nœud
- [ ] Certificat reconnu par le navigateur en local (mkcert)

## Phase 8 : cohérence avec le livre

Livre : *Fundamentals of Distributed Object Systems: The CORBA Perspective* (Tari et Bukhres, Wiley 2001).
Détail dans [livre/presentation.md](livre/presentation.md) et [livre/coherence.md](livre/coherence.md).

- [x] Identifier le livre et ses 11 chapitres
- [x] Première analyse de cohérence, chapitre par chapitre
- [ ] Vérifier l'analyse avec le texte réel du livre
- [ ] Ch. 1 Systèmes répartis : expliquer la limite du serveur central unique
- [ ] Ch. 2 CORBA : publier le contrat OpenAPI comme équivalent de l'IDL
- [ ] Ch. 3 Programmation : exemple côte à côte livre / projet
- [ ] Ch. 4 Adaptateurs d'objets : documenter la correspondance
- [ ] Ch. 5 Interopérabilité : TLS entre le serveur central et les nœuds
- [ ] Ch. 6 Cache : étiquette de version (ETag) et réponse « 304 Non modifié »
- [ ] Ch. 7 Nommage : enregistrement des nœuds au démarrage
- [ ] Ch. 8 Trading : choisir les nœuds selon l'espace libre (**prochain chapitre**)
- [ ] Ch. 9 Événements : heartbeats, WebSocket, canal d'événements interne
- [ ] Ch. 10 Transactions : état « en attente / validée / annulée » des versions
- [ ] Ch. 11 Requêtes : filtres et tri sur la liste des fichiers

---

## Prochaine étape conseillée

1. Terminer la **phase 2** (démonstrations de panne et de corruption) et vérifier la vue Administration.
2. Mettre à jour la **documentation** (phase 4).
3. Attaquer **PostgreSQL** puis les **heartbeats** (phase 5) : ce sont les deux écarts au cahier des charges les plus visibles.
