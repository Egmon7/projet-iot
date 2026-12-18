# DFS, phase 1 : architecture cible

```mermaid
flowchart TD
  U[Navigateur React] -->|HTTPS REST + WebSocket| C[Coordinateur FastAPI]
  C --> P[(PostgreSQL)]
  C -->|ordres authentifiés| A[Nœud A] & B[Nœud B] & D[Nœud C]
  A <-->|réplication directe| B
  B <-->|réplication directe| D
  A <-->|réplication directe| D
```

## Rôles
- Coordinateur : comptes, droits, versions, placement, surveillance, notifications. Aucun contenu durable.
- Nœuds A, B, C (et D conseillé pour reconstruire 3 copies) : disque propre, SHA-256, confirmations, heartbeats.
- PostgreSQL : métadonnées, partages, opérations, audit.

## Communication
1. Enregistrement du nœud (identifiant, adresse, espace libre), puis heartbeat toutes les 5 s ; hors ligne après 15 s.
2. Dépôt : droits, choix des nœuds, écriture sur A, copie A vers B, deux empreintes confirmées, version validée, notification.
3. Téléchargement : droits, choix d'une copie saine, vérification, envoi.
4. TLS partout et certificats mutuels entre services.

## Interfaces
Authentification, tableau de bord, gestionnaire de fichiers, dépôt, partage, historique et versions, administration.

## Structure cible
frontend/src/{components,pages,layouts,services,hooks,context,routes},
backend/coordinator/{api,services,models,security,database,events},
storage_nodes/node_agent/{api,services,storage,monitoring}, deployment/, tests/, documentation/.

## Choix
React + Vite + React Router + Tailwind ; FastAPI (OpenAPI automatique) ; PostgreSQL (écritures concurrentes) ;
WebSocket natif (suffisant sans Socket.IO) ; Docker Compose.

## Principes CORBA transposés
IDL : OpenAPI. ORB : couche client HTTP (analogie partielle). Naming : identifiant vers adresse.
Trading : choix selon état et espace. Event : WebSocket. Cache : validation par version.
Transaction : version en attente puis validée. Interoperability : HTTP/JSON.

## État actuel du code (écart avec la cible)
Prototype : SQLite, contenu relayé par le coordinateur, interrogation des nœuds (pas de heartbeat envoyé),
dossiers backend/ et web/, interface à trois vues (fichiers, activité, administration) avec thème clair et sombre. Réalisé : administration (supervision, suspension,
journal), retrait de partage, restauration de version. Manquant : WebSocket, tableau de bord, dossiers,
renommage, expiration des partages, TLS interne.
Multi-ordinateurs : la variable NODES accepte des adresses distinctes, mais le trafic reste en HTTP clair :
réservé à un réseau de test isolé.
